import { computed, Injectable, signal } from '@angular/core';

interface Order {
  readonly id: string;
  readonly supplier: string;
  readonly lateDays: number;
  readonly cents: number;
}

export const ORDERS: readonly Order[] = [
  { id: 'PC-1048', supplier: 'Atlas Suprimentos', lateDays: 8, cents: 1_248_000 },
  { id: 'PC-1051', supplier: 'Vértice Industrial', lateDays: 5, cents: 316_000 },
  { id: 'PC-1054', supplier: 'Nexo Distribuição', lateDays: 2, cents: 895_000 },
  { id: 'PC-1056', supplier: 'Campos Ferramentas', lateDays: 0, cents: 470_000 },
  { id: 'PC-1057', supplier: 'Horizonte Componentes', lateDays: 0, cents: 250_000 },
  { id: 'PC-1060', supplier: 'Lume Materiais', lateDays: 0, cents: 108_000 },
  { id: 'PC-1062', supplier: 'Alto Vale Equipamentos', lateDays: 0, cents: 640_000 },
  { id: 'PC-1064', supplier: 'Ponto Norte Logística', lateDays: 0, cents: 95_000 },
  { id: 'PC-1066', supplier: 'Atlas Suprimentos', lateDays: 0, cents: 181_000 },
  { id: 'PC-1067', supplier: 'Rio Claro Embalagens', lateDays: 0, cents: 205_000 },
  { id: 'PC-1068', supplier: 'Vértice Industrial', lateDays: 0, cents: 732_000 },
  { id: 'PC-1069', supplier: 'Nexo Distribuição', lateDays: 0, cents: 313_000 },
];

type Status = 'todos' | 'atrasados';
type ToolName = 'filtrar_pedidos' | 'resumir_pedidos' | 'preparar_acompanhamento';

interface Operation {
  readonly tool: ToolName;
  readonly label: string;
  readonly ok: boolean;
}

interface Failure {
  readonly error: string;
  readonly code: string;
  readonly retryable: false;
}

interface Draft {
  readonly order: Order;
  readonly text: string;
}

export const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

function matchStatus(status: Status): Order[] {
  return ORDERS.filter(order => status === 'todos' || order.lateDays > 0);
}

function isStatus(value: unknown): value is Status {
  return value === 'todos' || value === 'atrasados';
}

function normalize(value: string): string {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

@Injectable({ providedIn: 'root' })
export class Orders {
  readonly status = signal<Status>('todos');
  readonly search = signal('');
  readonly draft = signal<Draft | null>(null);
  readonly registered = signal<ReadonlySet<string>>(new Set());
  readonly operations = signal<readonly Operation[]>([]);
  readonly visible = computed(() => {
    const term = normalize(this.search());
    return matchStatus(this.status()).filter(order => normalize(order.id + ' ' + order.supplier).includes(term));
  });
  readonly overdue = this.summary('atrasados');

  toggleFilter(): void {
    this.status.update(status => status === 'todos' ? 'atrasados' : 'todos');
  }

  reset(): void {
    this.status.set('todos');
    this.search.set('');
    this.draft.set(null);
    this.registered.set(new Set());
    this.operations.set([]);
  }

  filter(status: unknown) {
    if (!isStatus(status)) {
      return this.failure('filtrar_pedidos', 'Informe a situação todos ou atrasados.', 'SITUACAO_INVALIDA');
    }
    this.search.set('');
    this.status.set(status);
    const orders = this.visible();
    this.record('filtrar_pedidos', `${orders.length} pedidos`);
    return { situacao: status, quantidade: orders.length, pedidos: orders.map(order => order.id) };
  }

  summarize(status: unknown) {
    if (!isStatus(status)) {
      return this.failure('resumir_pedidos', 'Informe a situação todos ou atrasados.', 'SITUACAO_INVALIDA');
    }
    const summary = this.summary(status);
    this.record('resumir_pedidos', currency.format(summary.totalCentavos / 100));
    return summary;
  }

  prepare(id: unknown) {
    if (typeof id !== 'string' || !/^PC-\d{4}$/i.test(id.trim())) {
      return this.failure('preparar_acompanhamento', 'Informe o identificador no formato PC-0000.', 'PEDIDO_INVALIDO');
    }
    const order = ORDERS.find(item => item.id === id.trim().toUpperCase());
    if (!order || order.lateDays === 0) {
      return this.failure('preparar_acompanhamento', 'Escolha um pedido em atraso.', 'PEDIDO_NAO_ATRASADO');
    }
    const text = `Solicitar à ${order.supplier} uma nova previsão de entrega. O pedido está ${order.lateDays} dias atrasado.`;
    this.draft.set({ order, text });
    const saved = this.registered().has(order.id);
    this.record('preparar_acompanhamento', saved ? 'Registrado nesta sessão' : 'Aguardando revisão');
    return { pedido: order.id, texto: text, situacao: saved ? 'registrado' : 'aguardando_revisao' };
  }

  confirm(): void {
    const draft = this.draft();
    if (draft) {
      this.registered.update(ids => new Set(ids).add(draft.order.id));
    }
  }

  private summary(status: Status) {
    const orders = matchStatus(status);
    const oldest = orders.reduce<Order | null>((mostLate, order) =>
      order.lateDays > (mostLate?.lateDays ?? 0) ? order : mostLate, null);
    return {
      quantidade: orders.length,
      totalCentavos: orders.reduce((total, order) => total + order.cents, 0),
      pedidoMaisAtrasado: oldest?.id ?? null,
    };
  }

  private record(tool: ToolName, label: string, ok = true): void {
    this.operations.update(operations => [...operations.slice(-7), { tool, label, ok }]);
  }

  private failure(tool: ToolName, error: string, code: string): Failure {
    this.record(tool, error, false);
    return { error, code, retryable: false };
  }
}
