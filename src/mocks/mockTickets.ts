import type { Ticket } from '../types/ticket';

export const INITIAL_TICKETS: Ticket[] = [
  {
    id: '1',
    code: '#1042',
    titlePreview: 'Impressora da recepção não puxa etiqueta e faz barulho',
    status: 'em_atendimento',
    priority: 'alta',
    updatedAt: '14:32',
    unreadCount: 1,
    messages: [
      {
        id: 'm1',
        sender: 'user',
        senderName: 'Você',
        type: 'text',
        content:
          'Pessoal, a impressora da recepção travou agora pouco e não está puxando etiqueta.',
        createdAt: '14:15'
      },
      {
        id: 'm2',
        sender: 'ti',
        senderName: 'Suporte TI',
        type: 'text',
        content:
          'Recebido! Já iniciamos o atendimento. Consegue mandar uma foto ou vídeo curto mostrando onde a etiqueta trava?',
        createdAt: '14:32'
      }
    ]
  },
  {
    id: '2',
    code: '#1041',
    titlePreview: 'Áudio: lentidão no acesso externo ao sistema',
    status: 'aguardando_usuario',
    priority: 'media',
    updatedAt: 'Ontem',
    messages: [
      {
        id: 'm3',
        sender: 'user',
        senderName: 'Você',
        type: 'audio',
        content: 'Áudio gravado pelo usuário (simulação)',
        durationLabel: '0:24',
        createdAt: 'Ontem, 17:10'
      },
      {
        id: 'm4',
        sender: 'ti',
        senderName: 'Suporte TI',
        type: 'text',
        content:
          'Oi! Testamos aqui e pedimos para confirmar se o problema continua fora da rede local hoje.',
        createdAt: 'Ontem, 17:45'
      }
    ]
  },
  {
    id: '3',
    code: '#1038',
    titlePreview: 'Solicitação de ajuste de atalho no navegador',
    status: 'resolvido',
    priority: 'baixa',
    updatedAt: '05/12',
    messages: [
      {
        id: 'm5',
        sender: 'user',
        senderName: 'Você',
        type: 'text',
        content: 'Preciso de ajuda para fixar o acesso rápido na tela inicial do computador.',
        createdAt: '05/12, 09:05'
      },
      {
        id: 'm6',
        sender: 'ti',
        senderName: 'Suporte TI',
        type: 'text',
        content: 'Tudo pronto e configurado! Se precisar de algo mais, é só responder aqui.',
        createdAt: '05/12, 09:30'
      }
    ]
  },
   {
    id: '4',
    code: '#1039',
    titlePreview: 'Solicitação de ajuste de atalho no navegador',
    status: 'aberto',
    priority: 'media',
    updatedAt: '05/12',
    messages: [
      {
        id: 'm5',
        sender: 'user',
        senderName: 'Você',
        type: 'text',
        content: 'Preciso de ajuda para fixar o acesso rápido na tela inicial do computador.',
        createdAt: '05/12, 09:05'
      },
      {
        id: 'm6',
        sender: 'ti',
        senderName: 'Suporte TI',
        type: 'text',
        content: 'Tudo pronto e configurado! Se precisar de algo mais, é só responder aqui.',
        createdAt: '05/12, 09:30'
      }
    ]
  }
];
