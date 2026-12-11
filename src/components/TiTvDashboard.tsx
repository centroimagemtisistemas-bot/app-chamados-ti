// Painel TV da área da TI: visão para televisão, o mais limpa e
// legível possível à distância.
//
// Mostra os indicadores principais em cartões grandes, os chamados
// mais urgentes por vencimento, a distribuição por unidade e
// categoria, a carga da equipe e os serviços agendados para hoje.
// Atualiza sozinho (relógio e percentuais) e tem botão de tela cheia
// para exibir na TV. É só leitura: clicar num chamado da lista de
// urgentes abre ele na fila da TI.

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Inbox,
  Maximize,
  Minimize,
  Timer,
  UserX,
  Users,
} from "lucide-react";
import type { Ticket } from "../types/ticket";
import type { Cadastros } from "../types/cadastros";
import { resolverPrazo, tempoLiquidoMs } from "../utils/prazos";
import { formatDurationFromMs } from "../utils/ticketWorkflow";
import { calcularProgressoPrazo } from "./PrazoProgressBar";

interface TiTvDashboardProps {
  tickets: Ticket[];
  cadastros: Cadastros;
  onOpenTicket: (ticketId: string) => void;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function chaveDiaLocal(data: Date): string {
  return `${data.getFullYear()}-${pad2(data.getMonth() + 1)}-${pad2(data.getDate())}`;
}

function chaveDiaIso(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return chaveDiaLocal(d);
}

function duracaoLiquidaMs(ticket: Ticket): number | null {
  if (!ticket.startedAt || !ticket.resolvedAt) return null;
  const inicio = new Date(ticket.startedAt).getTime();
  const fim = new Date(ticket.resolvedAt).getTime();
  if (Number.isNaN(inicio) || Number.isNaN(fim) || fim < inicio) {
    return null;
  }
  return Math.max(0, fim - inicio - (ticket.pausedDurationMs ?? 0));
}

function estaVencido(
  ticket: Ticket,
  cadastros: Cadastros,
  agoraMs: number,
): boolean {
  if (ticket.status === "resolvido" || ticket.status === "cancelado") {
    return false;
  }
  const prazo = resolverPrazo(ticket, cadastros);
  if (!prazo) return false;
  if (prazo.tipo === "data") {
    return prazo.vencimento ? agoraMs > prazo.vencimento.getTime() : false;
  }
  return tempoLiquidoMs(ticket, agoraMs) > (prazo.minutos ?? 0) * 60_000;
}

function corDaBarra(percentual: number): string {
  if (percentual >= 80) return "bg-rose-500";
  if (percentual >= 50) return "bg-amber-400";
  return "bg-emerald-400";
}

// Número que conta de um valor ao outro quando muda, em vez de
// trocar de repente (princípio de motion do LottieFiles/GSAP).
function NumeroAnimado({ valor }: { valor: number | string }) {
  const [exibido, setExibido] = useState(valor);
  const anteriorRef = useRef(valor);

  useEffect(() => {
    if (typeof valor !== "number" || typeof anteriorRef.current !== "number") {
      setExibido(valor);
      anteriorRef.current = valor;
      return;
    }
    const de = anteriorRef.current;
    const para = valor;
    anteriorRef.current = valor;
    if (de === para) {
      setExibido(para);
      return;
    }
    const inicio = performance.now();
    const duracao = 600;
    let raf = 0;
    const passo = (agora: number) => {
      const p = Math.min(1, (agora - inicio) / duracao);
      const ease = 1 - Math.pow(1 - p, 3);
      setExibido(Math.round(de + (para - de) * ease));
      if (p < 1) raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [valor]);

  return <>{exibido}</>;
}

interface ParticulaTv {
  x: number;
  y: number;
  raio: number;
  velocidade: number;
  opacidade: number;
  deriva: number;
}

const PRIORIDADE_ESTILO: Record<Ticket["priority"], string> = {
  alta: "bg-rose-500/20 text-rose-300 border border-rose-500/40",
  media: "bg-amber-400/20 text-amber-300 border border-amber-400/40",
  baixa: "bg-slate-500/20 text-slate-300 border border-slate-500/40",
};

export function TiTvDashboard({
  tickets,
  cadastros,
  onOpenTicket,
}: TiTvDashboardProps) {
  const [agora, setAgora] = useState(() => new Date());
  const [emTelaCheia, setEmTelaCheia] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Arte generativa de fundo (mesma ideia da tela de login, mais
  // discreta para não atrapalhar a leitura à distância): partículas
  // subindo devagar e uma linha de varredura descendo como o exame
  // de imagem.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let largura = 0;
    let altura = 0;
    let raf = 0;
    const particulas: ParticulaTv[] = Array.from({ length: 45 }, () => ({
      x: Math.random(),
      y: Math.random(),
      raio: 0.8 + Math.random() * 1.8,
      velocidade: 0.00008 + Math.random() * 0.0002,
      opacidade: 0.08 + Math.random() * 0.25,
      deriva: (Math.random() - 0.5) * 0.00015,
    }));
    let varreduraY = 0;

    const redimensionar = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      largura = rect.width;
      altura = rect.height;
      canvas.width = Math.max(1, Math.floor(largura * dpr));
      canvas.height = Math.max(1, Math.floor(altura * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    redimensionar();
    window.addEventListener("resize", redimensionar);

    const desenhar = () => {
      ctx.clearRect(0, 0, largura, altura);
      particulas.forEach((part) => {
        part.y -= part.velocidade;
        part.x += part.deriva;
        if (part.y < -0.02) {
          part.y = 1.02;
          part.x = Math.random();
        }
        if (part.x < -0.02) part.x = 1.02;
        if (part.x > 1.02) part.x = -0.02;
        ctx.beginPath();
        ctx.arc(part.x * largura, part.y * altura, part.raio, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(167, 243, 208, ${part.opacidade})`;
        ctx.fill();
      });
      varreduraY += 0.0009;
      if (varreduraY > 1.08) varreduraY = -0.08;
      const y = varreduraY * altura;
      const faixa = ctx.createLinearGradient(0, y - 70, 0, y + 70);
      faixa.addColorStop(0, "rgba(52, 211, 153, 0)");
      faixa.addColorStop(0.5, "rgba(52, 211, 153, 0.07)");
      faixa.addColorStop(1, "rgba(52, 211, 153, 0)");
      ctx.fillStyle = faixa;
      ctx.fillRect(0, y - 70, largura, 140);
      ctx.fillStyle = "rgba(110, 231, 183, 0.35)";
      ctx.fillRect(0, y - 1, largura, 2);
      raf = requestAnimationFrame(desenhar);
    };
    raf = requestAnimationFrame(desenhar);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", redimensionar);
    };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setAgora(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const sincronizar = () =>
      setEmTelaCheia(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sincronizar);
    return () =>
      document.removeEventListener("fullscreenchange", sincronizar);
  }, []);

  const alternarTelaCheia = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const agoraMs = agora.getTime();
  const hojeChave = chaveDiaLocal(agora);

  const metricas = useMemo(() => {
    const abertos = tickets.filter(
      (t) => t.status !== "resolvido" && t.status !== "cancelado",
    );
    const semAtendente = abertos.filter((t) => !t.assignedTo?.trim());
    const vencidos = abertos.filter((t) =>
      estaVencido(t, cadastros, agoraMs),
    );
    const emAtendimento = tickets.filter(
      (t) => t.status === "em_atendimento",
    );
    const resolvidosHoje = tickets.filter(
      (t) => chaveDiaIso(t.resolvedAt) === hojeChave,
    );
    const agendadosHoje = tickets.filter(
      (t) =>
        t.status !== "cancelado" &&
        chaveDiaIso(t.scheduledAt) === hojeChave,
    );
    const duracoes = tickets
      .map(duracaoLiquidaMs)
      .filter((d): d is number => d != null);
    const tempoMedio =
      duracoes.length > 0
        ? formatDurationFromMs(
            duracoes.reduce((a, b) => a + b, 0) / duracoes.length,
          )
        : "—";
    return {
      abertos: abertos.length,
      semAtendente: semAtendente.length,
      vencidos: vencidos.length,
      emAtendimento: emAtendimento.length,
      resolvidosHoje: resolvidosHoje.length,
      agendadosHoje,
      tempoMedio,
    };
  }, [tickets, cadastros, agoraMs, hojeChave]);

  const urgentes = useMemo(() => {
    const abertos = tickets.filter(
      (t) => t.status !== "resolvido" && t.status !== "cancelado",
    );
    const vencimento = (t: Ticket) =>
      resolverPrazo(t, cadastros)?.vencimento?.getTime() ??
      Number.POSITIVE_INFINITY;
    return [...abertos]
      .sort((a, b) => vencimento(a) - vencimento(b))
      .slice(0, 8);
  }, [tickets, cadastros]);

  const porUnidade = useMemo(() => {
    const mapa = new Map<string, number>();
    tickets
      .filter((t) => t.status !== "resolvido" && t.status !== "cancelado")
      .forEach((t) => {
        const chave = t.unit?.trim() || "Não informada";
        mapa.set(chave, (mapa.get(chave) ?? 0) + 1);
      });
    return Array.from(mapa.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [tickets]);

  const porCategoria = useMemo(() => {
    const mapa = new Map<string, number>();
    tickets
      .filter((t) => t.status !== "resolvido" && t.status !== "cancelado")
      .forEach((t) => {
        const chave = t.category?.trim() || "Não categorizado";
        mapa.set(chave, (mapa.get(chave) ?? 0) + 1);
      });
    return Array.from(mapa.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [tickets]);

  const equipe = useMemo(() => {
    const mapa = new Map<string, { ativos: number; resolvidos: number }>();
    tickets.forEach((t) => {
      const nome = t.assignedTo?.trim();
      if (!nome) return;
      const atual = mapa.get(nome) ?? { ativos: 0, resolvidos: 0 };
      if (t.status === "resolvido") atual.resolvidos += 1;
      else if (t.status !== "cancelado") atual.ativos += 1;
      mapa.set(nome, atual);
    });
    return Array.from(mapa.entries()).sort((a, b) =>
      a[0].localeCompare(b[0], "pt-BR"),
    );
  }, [tickets]);

  const maxUnidade = Math.max(1, ...porUnidade.map(([, n]) => n));
  const maxCategoria = Math.max(1, ...porCategoria.map(([, n]) => n));

  const kpis = [
    {
      rotulo: "Em aberto",
      valor: metricas.abertos,
      icone: <Inbox size={26} className="text-sky-400" />,
      destaque: false,
    },
    {
      rotulo: "Sem atendente",
      valor: metricas.semAtendente,
      icone: <UserX size={26} className="text-rose-400" />,
      destaque: metricas.semAtendente > 0,
    },
    {
      rotulo: "Prazo vencido",
      valor: metricas.vencidos,
      icone: <AlertTriangle size={26} className="text-rose-400" />,
      destaque: metricas.vencidos > 0,
    },
    {
      rotulo: "Em atendimento",
      valor: metricas.emAtendimento,
      icone: <Clock size={26} className="text-amber-400" />,
      destaque: false,
    },
    {
      rotulo: "Resolvidos hoje",
      valor: metricas.resolvidosHoje,
      icone: <CheckCircle2 size={26} className="text-emerald-400" />,
      destaque: false,
    },
    {
      rotulo: "Tempo médio",
      valor: metricas.tempoMedio,
      icone: <Timer size={26} className="text-indigo-400" />,
      destaque: false,
    },
  ];

  return (
    <div className="app-scroll-area relative flex-1 min-h-0 overflow-y-auto bg-slate-950 text-slate-100 p-4 sm:p-6">
      <style>{`
        @keyframes tv-fade-up {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes tv-alerta {
          0%, 100% { box-shadow: 0 0 0 0 rgba(244, 63, 94, 0.45); }
          50% { box-shadow: 0 0 24px 4px rgba(244, 63, 94, 0.35); }
        }
        .tv-animar { animation: tv-fade-up 0.6s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .tv-alerta { animation: tv-alerta 2s ease-in-out infinite; }
      `}</style>
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      />
      <div className="relative max-w-[1600px] mx-auto space-y-4 pb-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
              Central de Chamados · Painel TV
            </h2>
            <p className="text-sm text-slate-400 mt-0.5">
              {agora.toLocaleDateString("pt-BR", {
                weekday: "long",
                day: "2-digit",
                month: "long",
                year: "numeric",
              })}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-widest text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 rounded-full px-3 py-1.5">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
              </span>
              Ao vivo
            </span>
            <span className="text-3xl sm:text-4xl font-extrabold tabular-nums tracking-tight">
              {agora.toLocaleTimeString("pt-BR", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })}
            </span>
            <button
              type="button"
              onClick={alternarTelaCheia}
              title={emTelaCheia ? "Sair da tela cheia" : "Tela cheia"}
              className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer transition"
            >
              {emTelaCheia ? <Minimize size={20} /> : <Maximize size={20} />}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          {kpis.map((kpi, i) => (
            <div
              key={kpi.rotulo}
              className={`tv-animar rounded-2xl border p-4 ${
                kpi.destaque
                  ? "tv-alerta bg-rose-950/60 border-rose-500/60 ring-2 ring-rose-500/40"
                  : "bg-slate-900 border-slate-800"
              }`}
              style={{ animationDelay: `${0.05 + i * 0.07}s` }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {kpi.rotulo}
                </span>
                {kpi.icone}
              </div>
              <p className="text-4xl font-extrabold tabular-nums mt-2 whitespace-nowrap leading-none">
                <NumeroAnimado valor={kpi.valor} />
              </p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div
            className="tv-animar xl:col-span-2 rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden"
            style={{ animationDelay: "0.45s" }}
          >
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-lg font-bold">Mais urgentes</h3>
              <span className="text-xs font-semibold text-slate-400">
                por vencimento do prazo
              </span>
            </div>
            {urgentes.length > 0 ? (
              <div className="divide-y divide-slate-800">
                {urgentes.map((t) => {
                  const progresso = calcularProgressoPrazo(t, cadastros);
                  const vencido = progresso?.vencido ?? false;
                  const percentual = Math.min(
                    100,
                    Math.max(0, progresso?.percentual ?? 0),
                  );
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onOpenTicket(t.id)}
                      className="w-full text-left px-5 py-3.5 hover:bg-slate-800/60 transition cursor-pointer"
                    >
                      <div className="flex items-center gap-3 flex-wrap">
                        <span
                          className={`text-[11px] font-extrabold uppercase px-2 py-0.5 rounded ${PRIORIDADE_ESTILO[t.priority]}`}
                        >
                          {t.priority}
                        </span>
                        <span className="text-base font-bold">
                          {t.code}
                        </span>
                        <span className="text-base text-slate-200 truncate flex-1 min-w-40">
                          {t.internalSubject?.trim() ||
                            t.titlePreview?.trim() ||
                            "Sem assunto"}
                        </span>
                        <span className="text-sm text-slate-400">
                          {t.unit?.trim() || "Sem unidade"}
                          {t.sector?.trim() ? ` · ${t.sector.trim()}` : ""}
                        </span>
                        {t.assignedTo?.trim() ? (
                          <span className="text-sm font-semibold text-slate-200">
                            {t.assignedTo}
                          </span>
                        ) : (
                          <span className="text-xs font-extrabold uppercase px-2 py-0.5 rounded bg-rose-500 text-white animate-pulse">
                            Sem atendente
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 mt-2">
                        <div className="h-2.5 flex-1 rounded-full bg-slate-700/70 overflow-hidden">
                          {progresso && (
                            <div
                              className={`h-full rounded-full ${corDaBarra(progresso.percentual)}`}
                              style={{ width: `${percentual}%` }}
                            />
                          )}
                        </div>
                        <span
                          className={`text-sm font-bold shrink-0 ${
                            vencido ? "text-rose-400" : "text-slate-300"
                          }`}
                        >
                          {progresso
                            ? vencido
                              ? "Vencido"
                              : `${Math.round(progresso.percentual)}% · ${progresso.rotulo}`
                            : "Sem prazo"}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="px-5 py-8 text-center text-slate-400">
                Nenhum chamado em aberto no momento.
              </p>
            )}
          </div>

          <div className="space-y-4 tv-animar" style={{ animationDelay: "0.55s" }}>
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <h3 className="text-lg font-bold mb-3">Por unidade</h3>
              {porUnidade.length > 0 ? (
                <div className="space-y-3">
                  {porUnidade.map(([unidade, total]) => (
                    <div key={unidade}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-200 truncate">
                          {unidade}
                        </span>
                        <span className="font-extrabold tabular-nums">
                          {total}
                        </span>
                      </div>
                      <div className="h-2.5 mt-1 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-400"
                          style={{ width: `${(total / maxUnidade) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-400">Sem chamados em aberto.</p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <h3 className="text-lg font-bold mb-3">Por categoria</h3>
              {porCategoria.length > 0 ? (
                <div className="space-y-3">
                  {porCategoria.map(([categoria, total]) => (
                    <div key={categoria}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-200 truncate">
                          {categoria}
                        </span>
                        <span className="font-extrabold tabular-nums">
                          {total}
                        </span>
                      </div>
                      <div className="h-2.5 mt-1 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-indigo-400"
                          style={{ width: `${(total / maxCategoria) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-400">Sem chamados em aberto.</p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <h3 className="text-lg font-bold mb-3 flex items-center gap-2">
                <Users size={18} className="text-slate-400" />
                Equipe
              </h3>
              {equipe.length > 0 ? (
                <div className="space-y-2.5">
                  {equipe.map(([nome, carga]) => (
                    <div
                      key={nome}
                      className="flex items-center justify-between text-sm"
                    >
                      <span className="text-slate-200 font-semibold">
                        {nome}
                      </span>
                      <span className="text-slate-400">
                        <strong className="text-amber-300">
                          {carga.ativos} ativos
                        </strong>
                        {" · "}
                        <strong className="text-emerald-300">
                          {carga.resolvidos} resolv.
                        </strong>
                      </span>
                    </div>
                  ))}
                  {metricas.semAtendente > 0 && (
                    <div className="flex items-center justify-between text-sm pt-2 border-t border-slate-800">
                      <span className="text-slate-200 font-semibold">
                        Sem responsável
                      </span>
                      <strong className="text-rose-400">
                        {metricas.semAtendente} ativos
                      </strong>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-slate-400">Sem técnicos com chamados.</p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <h3 className="text-lg font-bold mb-3 flex items-center gap-2">
                <CalendarClock size={18} className="text-indigo-400" />
                Agendados para hoje
              </h3>
              {metricas.agendadosHoje.length > 0 ? (
                <div className="space-y-2.5">
                  {metricas.agendadosHoje.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onOpenTicket(t.id)}
                      className="w-full text-left flex items-center gap-2 text-sm hover:bg-slate-800/60 rounded-lg px-2 py-1.5 -mx-2 transition cursor-pointer"
                    >
                      <span className="font-extrabold text-indigo-300 tabular-nums shrink-0">
                        {new Date(t.scheduledAt!).toLocaleTimeString(
                          "pt-BR",
                          { hour: "2-digit", minute: "2-digit" },
                        )}
                      </span>
                      <span className="font-bold shrink-0">{t.code}</span>
                      <span className="text-slate-300 truncate">
                        {t.internalSubject?.trim() ||
                          t.titlePreview?.trim() ||
                          "Sem assunto"}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-400">
                  Nenhum serviço agendado para hoje.
                </p>
              )}
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-slate-500">
          Painel atualizado automaticamente · WhatsHelp — Centro de
          Referência em Imagem
        </p>
      </div>
    </div>
  );
}
