import { declareExperimentalWebMcpTool } from '@angular/core';
import { Orders } from './orders';

const statusSchema = {
  type: 'object',
  properties: {
    situacao: {
      type: 'string',
      enum: ['todos', 'atrasados'],
      description: 'Conjunto de pedidos a considerar.',
    },
  },
  required: ['situacao'],
  additionalProperties: false,
} as const;

const orderSchema = {
  type: 'object',
  properties: {
    pedido: { type: 'string', description: 'Identificador do pedido, por exemplo PC-1048.' },
  },
  required: ['pedido'],
  additionalProperties: false,
} as const;

export const TOOLS = [
  {
    name: 'filtrar_pedidos',
    description: 'Atualiza a lista de compras. Use para mostrar todos os pedidos ou só os atrasados na tela.',
    inputSchema: statusSchema,
  },
  {
    name: 'resumir_pedidos',
    description: 'Calcula a quantidade, o valor total em centavos e o pedido com mais dias de atraso. Use para responder sobre o conjunto solicitado.',
    inputSchema: statusSchema,
    annotations: { readOnlyHint: true },
  },
  {
    name: 'preparar_acompanhamento',
    description: 'Abre um rascunho de acompanhamento de um pedido atrasado para revisão. Use quando a pessoa quiser acompanhar um atraso.',
    inputSchema: orderSchema,
  },
] as const;

function response(result: object) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(result) }] };
}

export function registerPurchaseTools(orders: Orders): Promise<void[]> | null {
  const browserDocument = document as Document & { modelContext?: unknown };
  const browserNavigator = navigator as Navigator & { modelContext?: unknown };
  if (!browserDocument.modelContext && !browserNavigator.modelContext) {
    return null;
  }

  return Promise.all([
    declareExperimentalWebMcpTool({
      ...TOOLS[0],
      execute: ({ situacao }) => response(orders.filter(situacao)),
    }),
    declareExperimentalWebMcpTool({
      ...TOOLS[1],
      execute: ({ situacao }) => response(orders.summarize(situacao)),
    }),
    declareExperimentalWebMcpTool({
      ...TOOLS[2],
      execute: ({ pedido }) => response(orders.prepare(pedido)),
    }),
  ]);
}
