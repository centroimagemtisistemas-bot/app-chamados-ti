// Tela de login do WhatsHelp.
//
// Visual criativo e animado: painel da marca com arte generativa em
// canvas (partículas flutuando e uma linha de "varredura" que lembra
// o exame de imagem), cartões flutuantes com indicadores, e o
// formulário com entrada escalonada, balanço ao errar e botão com
// carregamento. Sem backend por enquanto: é uma demonstração, então
// qualquer e-mail e senha entram; a sessão fica guardada no navegador
// (localStorage quando "Lembrar de mim" está marcado, sessionStorage
// quando não está).

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  Mail,
  Timer,
  UserX,
} from "lucide-react";
import whatsHelpLogo from "../assets/WhatsHelpFull.png";

export interface DadosLogin {
  nome: string;
  email: string;
  lembrar: boolean;
}

interface LoginScreenProps {
  onLogin: (dados: DadosLogin) => void;
}

interface Particula {
  x: number;
  y: number;
  raio: number;
  velocidade: number;
  opacidade: number;
  deriva: number;
}

function nomeApartirDoEmail(email: string): string {
  const base = email.includes("@") ? email.split("@")[0] : email;
  const limpo = base.replace(/[._-]+/g, " ").trim();
  if (!limpo) return "Usuário";
  return limpo
    .split(" ")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");
}

export function LoginScreen({ onLogin }: LoginScreenProps) {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [lembrar, setLembrar] = useState(true);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [mostrarAjudaSenha, setMostrarAjudaSenha] = useState(false);
  const [chaveBalanço, setChaveBalanço] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Arte generativa do painel da marca: partículas subindo devagar e
  // uma linha de varredura que desce como o exame de imagem.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let largura = 0;
    let altura = 0;
    let raf = 0;
    const particulas: Particula[] = Array.from({ length: 70 }, () => ({
      x: Math.random(),
      y: Math.random(),
      raio: 0.8 + Math.random() * 2.2,
      velocidade: 0.00012 + Math.random() * 0.00035,
      opacidade: 0.15 + Math.random() * 0.5,
      deriva: (Math.random() - 0.5) * 0.0002,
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

      // Partículas
      particulas.forEach((p) => {
        p.y -= p.velocidade;
        p.x += p.deriva;
        if (p.y < -0.02) {
          p.y = 1.02;
          p.x = Math.random();
        }
        if (p.x < -0.02) p.x = 1.02;
        if (p.x > 1.02) p.x = -0.02;
        ctx.beginPath();
        ctx.arc(p.x * largura, p.y * altura, p.raio, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(167, 243, 208, ${p.opacidade})`;
        ctx.fill();
      });

      // Linha de varredura
      varreduraY += 0.0016;
      if (varreduraY > 1.08) varreduraY = -0.08;
      const y = varreduraY * altura;
      const faixa = ctx.createLinearGradient(0, y - 90, 0, y + 90);
      faixa.addColorStop(0, "rgba(52, 211, 153, 0)");
      faixa.addColorStop(0.5, "rgba(52, 211, 153, 0.18)");
      faixa.addColorStop(1, "rgba(52, 211, 153, 0)");
      ctx.fillStyle = faixa;
      ctx.fillRect(0, y - 90, largura, 180);
      ctx.fillStyle = "rgba(110, 231, 183, 0.85)";
      ctx.fillRect(0, y - 1, largura, 2);

      raf = requestAnimationFrame(desenhar);
    };
    raf = requestAnimationFrame(desenhar);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", redimensionar);
    };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (carregando) return;
    if (!email.trim() || !senha.trim()) {
      setErro("Informe o e-mail e a senha para entrar.");
      setChaveBalanço((n) => n + 1);
      return;
    }
    setErro(null);
    setCarregando(true);
    window.setTimeout(() => {
      onLogin({
        nome: nomeApartirDoEmail(email.trim()),
        email: email.trim(),
        lembrar,
      });
    }, 900);
  };

  return (
    <div className="min-h-dvh w-full flex bg-white">
      <style>{`
        @keyframes login-fade-up {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes login-flutuar {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
        @keyframes login-balanço {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-8px); }
          40% { transform: translateX(8px); }
          60% { transform: translateX(-5px); }
          80% { transform: translateX(5px); }
        }
        @keyframes login-brilho {
          0%, 100% { opacity: 0.5; }
          50% { opacity: 1; }
        }
        .login-animar { animation: login-fade-up 0.6s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .login-flutuar { animation: login-flutuar 5s ease-in-out infinite; }
        .login-brilho { animation: login-brilho 2.4s ease-in-out infinite; }
        .login-balanço { animation: login-balanço 0.45s ease-in-out; }
      `}</style>

      {/* Painel da marca */}
      <div className="hidden lg:flex relative flex-1 flex-col justify-between overflow-hidden bg-emerald-950 text-white p-10 xl:p-14">
        <div className="absolute inset-0 bg-linear-to-br from-emerald-950 via-emerald-900 to-teal-950" />
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full"
          aria-hidden="true"
        />
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-emerald-500/20 blur-3xl login-brilho" />
        <div className="absolute -bottom-32 -right-16 w-96 h-96 rounded-full bg-teal-400/20 blur-3xl login-brilho" />

        <div className="relative login-animar" style={{ animationDelay: "0.05s" }}>
          <span className="inline-block bg-white rounded-2xl px-3 py-2 shadow-lg">
            <img
              src={whatsHelpLogo}
              alt="Logo WhatsHelp"
              className="h-12 w-auto object-contain"
            />
          </span>
          <p className="text-emerald-200/90 text-sm font-semibold tracking-widest uppercase mt-4">
            Centro de Referência em Imagem
          </p>
        </div>

        <div className="relative space-y-6">
          <h1
            className="text-4xl xl:text-5xl font-extrabold leading-tight login-animar"
            style={{ animationDelay: "0.15s" }}
          >
            A TI a um toque de distância.
          </h1>
          <p
            className="text-emerald-100/80 text-lg leading-relaxed max-w-md login-animar"
            style={{ animationDelay: "0.25s" }}
          >
            Abra chamados, acompanhe o atendimento e veja quando tudo for
            resolvido, sem sair da sua rotina de exames.
          </p>

          <div className="flex flex-col gap-3 max-w-md">
            <div
              className="login-animar login-flutuar flex items-center gap-3 rounded-2xl bg-white/10 backdrop-blur border border-white/15 px-4 py-3"
              style={{ animationDelay: "0.35s" }}
            >
              <span className="p-2 rounded-xl bg-emerald-500/30 text-emerald-200">
                <CheckCircle2 size={18} />
              </span>
              <div className="text-sm">
                <p className="font-bold">Chamado #1122 resolvido</p>
                <p className="text-emerald-100/70">
                  Tomógrafo voltou a enviar os exames
                </p>
              </div>
            </div>
            <div
              className="login-animar login-flutuar flex items-center gap-3 rounded-2xl bg-white/10 backdrop-blur border border-white/15 px-4 py-3"
              style={{ animationDelay: "0.5s", animationDuration: "6s" }}
            >
              <span className="p-2 rounded-xl bg-amber-400/25 text-amber-200">
                <Timer size={18} />
              </span>
              <div className="text-sm">
                <p className="font-bold">Tempo médio de resolução: 1h 7min</p>
                <p className="text-emerald-100/70">
                  Nos chamados resolvidos da equipe
                </p>
              </div>
            </div>
            <div
              className="login-animar login-flutuar flex items-center gap-3 rounded-2xl bg-white/10 backdrop-blur border border-white/15 px-4 py-3"
              style={{ animationDelay: "0.65s", animationDuration: "7s" }}
            >
              <span className="p-2 rounded-xl bg-rose-500/30 text-rose-200">
                <UserX size={18} />
              </span>
              <div className="text-sm">
                <p className="font-bold">3 chamados aguardando atendente</p>
                <p className="text-emerald-100/70">
                  A equipe de TI já foi avisada
                </p>
              </div>
            </div>
          </div>
        </div>

        <p
          className="relative text-xs text-emerald-100/60 login-animar"
          style={{ animationDelay: "0.75s" }}
        >
          Viçosa-MG · Ponte Nova-MG — 3 unidades, uma só TI.
        </p>
      </div>

      {/* Formulário */}
      <div className="flex-1 flex items-center justify-center px-4 py-8 sm:px-8 bg-slate-50">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex justify-center mb-5 login-animar">
            <img
              src={whatsHelpLogo}
              alt="Logo WhatsHelp"
              className="h-25 w-auto object-contain"
            />
          </div>

          <div key={chaveBalanço} className={chaveBalanço > 0 ? "login-balanço" : ""}>
            <h2
              className="text-2xl sm:text-3xl font-extrabold text-slate-900 login-animar"
              style={{ animationDelay: "0.1s" }}
            >
              Bem-vindo de volta
            </h2>
            <p
              className="text-sm text-slate-500 mt-1.5 login-animar"
              style={{ animationDelay: "0.18s" }}
            >
              Entre com sua conta para acompanhar seus chamados.
            </p>

            <form
              onSubmit={handleSubmit}
              className="mt-7 space-y-4"
              noValidate
            >
              <div
                className="login-animar"
                style={{ animationDelay: "0.26s" }}
              >
                <label
                  htmlFor="login-email"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5"
                >
                  E-mail ou usuário
                </label>
                <div className="relative">
                  <Mail
                    size={17}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                  <input
                    id="login-email"
                    type="text"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (erro) setErro(null);
                    }}
                    placeholder="voce@centroimagem.com.br"
                    className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3 py-3 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 transition"
                  />
                </div>
              </div>

              <div
                className="login-animar"
                style={{ animationDelay: "0.34s" }}
              >
                <label
                  htmlFor="login-senha"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5"
                >
                  Senha
                </label>
                <div className="relative">
                  <Lock
                    size={17}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                  <input
                    id="login-senha"
                    type={mostrarSenha ? "text" : "password"}
                    autoComplete="current-password"
                    value={senha}
                    onChange={(e) => {
                      setSenha(e.target.value);
                      if (erro) setErro(null);
                    }}
                    placeholder="Sua senha"
                    className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-11 py-3 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarSenha((v) => !v)}
                    aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer transition"
                  >
                    {mostrarSenha ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              {erro && (
                <p className="text-sm text-rose-600 font-semibold bg-rose-50 border border-rose-200 rounded-xl px-3 py-2.5">
                  {erro}
                </p>
              )}

              <div
                className="flex items-center justify-between login-animar"
                style={{ animationDelay: "0.42s" }}
              >
                <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={lembrar}
                    onChange={(e) => setLembrar(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer"
                  />
                  Lembrar de mim
                </label>
                <button
                  type="button"
                  onClick={() => setMostrarAjudaSenha((v) => !v)}
                  className="text-sm font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                >
                  Esqueci a senha
                </button>
              </div>

              {mostrarAjudaSenha && (
                <p className="text-xs text-slate-600 leading-relaxed bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5">
                  Sem problema: fale com a equipe de TI para redefinir sua
                  senha.
                </p>
              )}

              <button
                type="submit"
                disabled={carregando}
                className="login-animar w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-70 text-white text-sm font-bold shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 cursor-pointer transition active:scale-[0.99]"
                style={{ animationDelay: "0.5s" }}
              >
                {carregando ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    Entrando...
                  </>
                ) : (
                  "Entrar"
                )}
              </button>
            </form>

            <div
              className="login-animar mt-6 flex gap-2.5 rounded-xl bg-slate-100 border border-slate-200 px-3.5 py-3"
              style={{ animationDelay: "0.58s" }}
            >
              <Info size={16} className="text-slate-500 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-600 leading-relaxed">
                <strong>Demonstração:</strong> qualquer e-mail e senha entram
                por enquanto. A autenticação de verdade chega com o backend.
              </p>
            </div>

            <p
              className="login-animar text-center text-xs text-slate-400 mt-6"
              style={{ animationDelay: "0.66s" }}
            >
              WhatsHelp · Centro de Referência em Imagem
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
