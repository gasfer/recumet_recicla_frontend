import { Component, Input, OnChanges, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ChartModule } from 'primeng/chart';
import type { ChartData } from 'chart.js';
import { DecimalFormatService } from 'src/app/services/decimal-format.service';
import { DashboardOverview } from '../../interfaces/overview.interface';

@Component({
  selector: 'app-dashboard-statistics', standalone: true,
  imports: [CommonModule, FormsModule, ChartModule],
  templateUrl: './dashboard-statistics.component.html',
  styleUrls: ['./dashboard-statistics.component.scss'],
})
export class DashboardStatisticsComponent implements OnChanges, OnInit, OnDestroy {
  readonly decimals = inject(DecimalFormatService);
  readonly overview = signal<DashboardOverview | null>(null);
  @Input({ required: true }) set data(value: DashboardOverview | null) { this.overview.set(value); }
  @Input({ required: true }) month = '';
  @Input() prioritizeFinance = false;
  @Input() accessCount = 0;
  private readonly selectedCurrency = signal('');
  get currency(): string { return this.selectedCurrency(); }
  set currency(value: string) { this.selectedCurrency.set(value); }
  readonly themeVersion = signal(0);
  private observer?: MutationObserver;
  readonly currencies = computed(() => {
    const data = this.overview();
    const currencies = [...new Set((data?.finance || []).map(row => row.currency))].sort();
    return currencies.length ? currencies : data?.financeEnabled ? ['BOB'] : [];
  });
  readonly financeCards = computed(() => this.currencies().map(currency => {
    const rows = (this.overview()?.finance || []).filter(row => row.currency === currency && this.inPeriod(row.day));
    return { currency, incoming: this.decimals.sum(rows.filter(row => row.direction === 'IN').map(row => row.amount)),
      outgoing: this.decimals.sum(rows.filter(row => row.direction === 'OUT').map(row => row.amount)) };
  }));
  readonly selectedDays = computed(() => {
    const data = this.overview();
    return data?.period === 'day' && data.date ? [data.date]
      : Array.from({ length: data?.days || 0 }, (_, index) => this.month + '-' + String(index + 1).padStart(2, '0'));
  });
  get periodSuffix(): string { return this.overview()?.period === 'day' ? 'del día' : 'del mes'; }
  private inPeriod(day: string): boolean { const data = this.overview(); return data?.period === 'day' ? day === data.date : day.startsWith(this.month); }
  readonly activityChart = computed(() => {
    this.themeVersion();
    const overview = this.overview();
    const counts = new Map(overview?.daily.map(row => [row.day, row.count]));
    return { labels: this.selectedDays().map(day => String(Number(day.slice(-2)))), datasets: [{
      label: 'Eventos registrados', data: this.selectedDays().map(day => counts.get(day) || 0),
      borderColor: this.color('--color-primary-hover'), backgroundColor: this.color('--color-success-light'),
      fill: true, tension: 0.3, pointRadius: 2, pointHoverRadius: 5, borderWidth: 2,
    }] };
  });
  readonly modulesChart = computed(() => {
    this.themeVersion();
    return { labels: this.overview()?.modules.map(row => row.label) || [], datasets: [{
      data: this.overview()?.modules.map(row => row.count) || [],
      backgroundColor: ['--color-primary-hover', '--color-info', '--color-warning', '--color-accent-violet', '--color-accent-cyan', '--color-accent-orange'].map(token => this.color(token)),
      borderColor: this.color('--color-surface'), borderWidth: 2,
    }] };
  });
  readonly chartOptions = computed(() => {
    this.themeVersion();
    const text = this.color('--color-text-muted');
    return { locale: 'es-BO', responsive: true, maintainAspectRatio: false, animation: false as const,
      plugins: { legend: { display: false }, tooltip: { enabled: true } },
      scales: { x: { title: { display: true, text: 'Día del mes', color: text }, ticks: { color: text, maxTicksLimit: 10 }, grid: { display: false } },
        y: { beginAtZero: true, ticks: { color: text, precision: 0 }, grid: { color: this.color('--color-border') } } },
    };
  });
  readonly donutOptions = computed(() => {
    this.themeVersion();
    return { locale: 'es-BO', responsive: true, maintainAspectRatio: false, animation: false as const, cutout: '74%', plugins: { legend: { display: false } } };
  });
  readonly financeOptions = computed(() => {
    const options = this.chartOptions();
    return { ...options, scales: { ...options.scales, y: { ...options.scales.y,
      title: { display: true, text: this.currency, color: this.color('--color-text-muted') },
      ticks: { color: this.color('--color-text-muted'), maxTicksLimit: 6 },
    } } };
  });
  financeChart: ChartData<'bar'> = { labels: [], datasets: [] };


  ngOnChanges(): void {
    if (!this.overview()) return;
    if (!this.currencies().includes(this.currency)) this.currency = this.currencies()[0] || '';
    this.updateFinanceChart();
  }
  ngOnInit(): void {
    this.observer = new MutationObserver(() => { this.themeVersion.update(value => value + 1); this.updateFinanceChart(); });
    this.observer.observe(document.body, { attributes: true, attributeFilter: ['data-bs-theme'] });
  }
  ngOnDestroy(): void { this.observer?.disconnect(); }
  get scopeLabel(): string { return this.overview()?.scope === 'team' ? 'Actividad autorizada del equipo' : 'Mi actividad'; }
  comparison(current: number, previous: number): string {
    const previousLabel = this.overview()?.period === 'day' ? 'día anterior' : 'mes anterior';
    return previous ? `${current >= previous ? '+' : ''}${new Intl.NumberFormat('es-BO', { maximumFractionDigits: 1 }).format((current - previous) / previous * 100)} % frente al ${previousLabel}` : `Sin base de comparación del ${previousLabel}`;
  }
  updateFinanceChart(): void {
    const rows = (this.overview()?.finance || []).filter(row => row.currency === this.currency && this.inPeriod(row.day));
    const days = this.selectedDays();
    this.financeChart = { labels: days.map(day => day.slice(-2)), datasets: ['IN', 'OUT'].map((direction, index) => ({
      label: `${index ? 'Egresos' : 'Ingresos'} (${this.currency})`,
      data: days.map(day => Number(rows.find(row => row.day === day && row.direction === direction)?.amount || 0)),
      backgroundColor: this.color(index ? '--color-info' : '--color-primary-hover'), borderRadius: 3,
    })) };
  }
  financeValue(day: number, direction: string): string {
    const key = `${this.month}-${String(day).padStart(2, '0')}`;
    return this.decimals.format(this.overview()?.finance.find(row => row.day === key && row.direction === direction && row.currency === this.currency)?.amount || 0, 'money');
  }

  private color(token: string): string { return getComputedStyle(document.body).getPropertyValue(token).trim(); }
}
