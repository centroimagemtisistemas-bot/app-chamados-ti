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
  },
  {
    id: '5',
    code: '#1037',
    titlePreview: 'Computador reinicia sozinho durante o expediente',
    status: 'em_atendimento',
    priority: 'alta',
    updatedAt: '10:42',
    unreadCount: 2,
    messages: [
      {
        id: 'm7',
        sender: 'user',
        senderName: 'Você',
        type: 'text',
        content:
          'Meu computador reiniciou duas vezes hoje enquanto eu estava trabalhando. Podem verificar?',
        createdAt: '10:18'
      },
      {
        id: 'm8',
        sender: 'ti',
        senderName: 'Suporte TI',
        type: 'text',
        content:
          'Estamos verificando os registros do equipamento. Você percebeu alguma mensagem de erro antes de reiniciar?',
        createdAt: '10:42'
      }
    ]
  },
  {
    id: '6',
    code: '#1036',
    titlePreview: 'Acesso ao Wi-Fi instável na sala de reuniões',
    status: 'aberto',
    priority: 'media',
    updatedAt: '10:05',
    messages: [
      {
        id: 'm9',
        sender: 'user',
        senderName: 'Você',
        type: 'text',
        content:
          'A conexão Wi-Fi cai com frequência na sala de reuniões do segundo andar.',
        createdAt: '10:05'
      }
    ]
  },
  {
    id: '7',
    code: '#1035',
    titlePreview: 'Áudio: não consigo entrar no e-mail corporativo',
    status: 'aguardando_usuario',
    priority: 'alta',
    updatedAt: '09:50',
    messages: [
      {
        id: 'm10',
        sender: 'user',
        senderName: 'Você',
        type: 'audio',
        content: 'Áudio gravado pelo usuário (simulação)',
        durationLabel: '0:18',
        createdAt: '09:20'
      },
      {
        id: 'm11',
        sender: 'ti',
        senderName: 'Suporte TI',
        type: 'text',
        content:
          'Enviamos uma redefinição de senha. Tente acessar novamente e nos avise se funcionou.',
        createdAt: '09:50'
      }
    ]
  },
  {
    id: '8',
    code: '#1034',
    titlePreview: 'Solicitação de instalação do leitor de PDF',
    status: 'resolvido',
    priority: 'baixa',
    updatedAt: 'Ontem',
    messages: [
      {
        id: 'm12',
        sender: 'user',
        senderName: 'Você',
        type: 'text',
        content: 'Preciso abrir e assinar documentos PDF neste computador.',
        createdAt: 'Ontem, 15:10'
      },
      {
        id: 'm13',
        sender: 'ti',
        senderName: 'Suporte TI',
        type: 'text',
        content:
          'O leitor de PDF foi instalado e testado. Você já pode abrir e assinar os documentos.',
        createdAt: 'Ontem, 15:36'
      }
    ]
  },
  {
    id: '9',
    code: '#1033',
    titlePreview: 'Monitor externo aparece sem sinal',
    status: 'em_atendimento',
    priority: 'media',
    updatedAt: 'Ontem',
    messages: [
      {
        id: 'm14',
        sender: 'user',
        senderName: 'Você',
        type: 'text',
        content:
          'Conectei o monitor externo ao notebook, mas aparece a mensagem “sem sinal”.',
        createdAt: 'Ontem, 14:02'
      },
      {
        id: 'm15',
        sender: 'ti',
        senderName: 'Suporte TI',
        type: 'text',
        content:
          'Vamos testar outra porta e verificar as configurações de projeção. Qual cabo está usando?',
        createdAt: 'Ontem, 14:25'
      }
    ]
  },
  {
    id: '10',
    code: '#1032',
    titlePreview: 'Pedido de acesso à pasta compartilhada do financeiro',
    status: 'aguardando_usuario',
    priority: 'baixa',
    updatedAt: 'Ontem',
    messages: [
      {
        id: 'm16',
        sender: 'user',
        senderName: 'Você',
        type: 'text',
        content:
          'Preciso consultar a pasta compartilhada do financeiro para fechar um relatório.',
        createdAt: 'Ontem, 11:40'
      },
      {
        id: 'm17',
        sender: 'ti',
        senderName: 'Suporte TI',
        type: 'text',
        content:
          'Pode confirmar o nome do seu gestor para validarmos a permissão de acesso?',
        createdAt: 'Ontem, 12:05'
      }
    ]
  },
  {
    id: '11',
    code: '#1031',
    titlePreview: 'Sistema de vendas apresenta erro ao finalizar pedido',
    status: 'aberto',
    priority: 'alta',
    unreadCount: 1,
    updatedAt: 'Ontem',
    messages: [
      {
        id: 'm18',
        sender: 'user',
        senderName: 'Você',
        type: 'text',
        content:
          'O sistema de vendas mostra um erro ao finalizar o pedido e não conclui a operação.',
        createdAt: 'Ontem, 10:12'
      }
    ]
  },
  {
    id: '12',
    code: '#1030',
    titlePreview: 'Teclado sem fio desconecta depois de alguns minutos',
    status: 'resolvido',
    priority: 'baixa',
    updatedAt: '06/12',
    messages: [
      {
        id: 'm19',
        sender: 'user',
        senderName: 'Você',
        type: 'text',
        content:
          'O teclado sem fio para de responder depois de alguns minutos de uso.',
        createdAt: '06/12, 13:15'
      },
      {
        id: 'm20',
        sender: 'ti',
        senderName: 'Suporte TI',
        type: 'text',
        content:
          'Trocamos as pilhas e conectamos o receptor novamente. O teclado está funcionando normalmente.',
        createdAt: '06/12, 13:42'
      }
    ]
  },
  {
    id: '13',
    code: '#1029',
    titlePreview: 'Acesso à VPN falha fora do escritório',
    status: 'em_atendimento',
    priority: 'alta',
    updatedAt: '06/12',
    messages: [
      {
        id: 'm21',
        sender: 'user',
        senderName: 'Você',
        type: 'text',
        content:
          'Não consigo conectar à VPN quando trabalho de casa; aparece uma mensagem de autenticação inválida.',
        createdAt: '06/12, 09:08'
      },
      {
        id: 'm22',
        sender: 'ti',
        senderName: 'Suporte TI',
        type: 'text',
        content:
          'Estamos revisando sua autenticação. Por segurança, não envie sua senha por aqui.',
        createdAt: '06/12, 09:30'
      }
    ]
  },
  {
    id: '14',
    code: '#1028',
    titlePreview: 'Telefone IP não completa chamadas externas',
    status: 'aberto',
    priority: 'media',
    updatedAt: '06/12',
    messages: [
      {
        id: 'm23',
        sender: 'user',
        senderName: 'Você',
        type: 'text',
        content:
          'O telefone IP recebe chamadas, mas não consegue completar ligações para números externos.',
        createdAt: '06/12, 08:25'
      }
    ]
  }
];
