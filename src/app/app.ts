import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PoButtonModule, PoFieldModule, PoTableColumn, PoTableModule, PoTagModule } from '@po-ui/ng-components';
import { currency, ORDERS, Orders } from './orders';
import { registerPurchaseTools, TOOLS } from './webmcp';

@Component({
  selector: 'app-root',
  imports: [FormsModule, PoButtonModule, PoFieldModule, PoTableModule, PoTagModule],
  templateUrl: './app.html',
})
export class App {
  readonly orders = inject(Orders);
  readonly tools = TOOLS;
  readonly total = ORDERS.length;
  readonly mode = signal<'checking' | 'available' | 'unavailable' | 'error'>('checking');
  readonly examples = {
    filtrar_pedidos: { input: '{"situacao":"atrasados"}', effect: 'Mostra os 3 pedidos atrasados na lista.' },
    resumir_pedidos: { input: '{"situacao":"atrasados"}', effect: 'Retorna o total e o pedido mais atrasado.' },
    preparar_acompanhamento: { input: '{"pedido":"PC-1048"}', effect: 'Abre o rascunho para revisão.' },
  };
  readonly columns: PoTableColumn[] = [
    { property: 'id', label: 'Pedido', type: 'cellTemplate' },
    { property: 'supplier', label: 'Fornecedor' },
    { property: 'delay', label: 'Atraso' },
    { property: 'value', label: 'Valor' },
    { property: 'status', label: 'Situação', type: 'cellTemplate' },
  ];
  readonly rows = computed(() => this.orders.visible().map(order => ({
    id: order.id,
    supplier: order.supplier,
    delay: order.lateDays ? `${order.lateDays} dias` : '—',
    late: order.lateDays > 0,
    value: this.money(order.cents),
    status: this.orders.registered().has(order.id) ? 'Em acompanhamento'
      : order.lateDays > 0 ? 'Atrasado' : 'No prazo',
  })));

  constructor() {
    const registration = registerPurchaseTools(this.orders);
    if (!registration) {
      this.mode.set('unavailable');
      return;
    }
    registration.then(
      () => this.mode.set('available'),
      () => this.mode.set('error'),
    );
  }

  money(cents: number): string {
    return currency.format(cents / 100);
  }
}
