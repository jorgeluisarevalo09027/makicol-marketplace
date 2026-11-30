import { Component, input, computed } from '@angular/core';

interface AzureService {
  name: string;
  tier: string;
  icon: string;
  baseCost: number;
  scaledCost: number;
  description: string;
  category: 'compute' | 'data' | 'delivery' | 'security' | 'messaging';
  /** Estado objetivo (propuesta, no existe hoy). Se rotula en la tabla. */
  objetivo?: boolean;
  /** Costo por uso sin volumen estimado: se muestra este texto y no suma al total. */
  variable?: string;
}

@Component({
  selector: 'app-cost-table',
  standalone: true,
  styles: [`
    /* Patrón de international-shipping: scroll horizontal con ancho mínimo en móvil. */
    .ct-scroll { overflow-x: auto; }
    @media (max-width: 640px) { .ct-grid { min-width: 640px; } }
  `],
  template: `
    <div class="glass-card rounded-2xl overflow-hidden">
      <div class="px-6 py-5 border-b border-slate-700/50 flex items-center justify-between">
        <div>
          <h3 class="text-white font-bold text-lg">Infraestructura Azure — Marketplace</h3>
          <p class="text-slate-400 text-sm mt-0.5">Costos mensuales estimados por servicio (USD). Estimaciones propias sin cotización vigente; verificar en la calculadora de Azure. Las filas con la etiqueta «Propuesta» son estado objetivo: aún no existen.</p>
        </div>
        <div class="flex gap-2">
          <span class="px-2.5 py-1 rounded-lg bg-slate-700/50 text-slate-400 text-xs">Base</span>
          <span class="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-400 text-xs border border-sky-500/25">Escalado</span>
        </div>
      </div>

      <!-- Scroll horizontal en móvil: la rejilla de 12 columnas conserva un ancho mínimo
           legible en vez de aplastarse dentro del overflow-hidden del card. -->
      <div class="ct-scroll">
      <!-- Table header -->
      <div class="ct-grid grid grid-cols-12 px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-800/80">
        <div class="col-span-5">Servicio</div>
        <div class="col-span-3">Tier</div>
        <div class="col-span-2 text-right">Base</div>
        <div class="col-span-2 text-right">Escalado</div>
      </div>

      <!-- Rows -->
      @for (service of services(); track service.name) {
        <div class="ct-grid grid grid-cols-12 px-6 py-4 border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors duration-150 items-center">
          <div class="col-span-5 flex items-center gap-3">
            <span class="text-xl">{{ service.icon }}</span>
            <div>
              <div class="text-white text-sm font-medium">
                {{ service.name }}
                @if (service.objetivo) {
                  <span class="ml-1.5 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/25">Propuesta</span>
                }
              </div>
              <div class="text-slate-500 text-xs">{{ service.description }}</div>
            </div>
          </div>
          <div class="col-span-3">
            <span class="px-2 py-0.5 rounded-md text-xs font-medium"
                  [class]="tierClass(service.category)">
              {{ service.tier }}
            </span>
          </div>
          @if (service.variable) {
            <div class="col-span-4 text-right">
              <span class="text-slate-400 text-xs font-mono">{{ service.variable }}</span>
            </div>
          } @else {
            <div class="col-span-2 text-right">
              <span class="text-slate-400 text-sm font-mono">\${{ service.baseCost }}</span>
            </div>
            <div class="col-span-2 text-right">
              <span class="text-sky-400 text-sm font-mono font-semibold">\${{ service.scaledCost }}</span>
            </div>
          }
        </div>
      }
      </div>

      <!-- Total row -->
      <div class="px-6 py-5 bg-gradient-to-r from-sky-500/8 to-indigo-500/8 border-t border-sky-500/20">
        <div class="flex items-center justify-between">
          <div>
            <span class="text-white font-bold text-base">Total Mensual Estimado</span>
            <p class="text-slate-400 text-xs mt-0.5">Sin incluir tráfico de excepciones ni el correo por uso</p>
          </div>
          <div class="flex items-center gap-6">
            <div class="text-center">
              <div class="text-slate-400 text-xl font-bold font-mono">\${{ baseTotal() }}</div>
              <div class="text-slate-500 text-xs">50 productores</div>
            </div>
            <div class="w-px h-8 bg-slate-200"></div>
            <div class="text-center">
              <div class="text-sky-400 text-2xl font-bold font-mono">\${{ scaledTotal() }}</div>
              <div class="text-sky-600 text-xs">1,000 productores</div>
            </div>
          </div>
        </div>
      </div>

      <div class="px-6 py-4 border-t border-slate-800/50">
        <p class="text-slate-500 text-xs leading-relaxed">
          Notificaciones (propuesta): Azure SignalR Standard ≈ USD 49 al mes por unidad (1.000 conexiones simultáneas); en
          desarrollo basta el nivel Free (20 conexiones). El correo cobra USD 0,00025 por correo más USD 0,00012 por MB
          (≈ USD 0,27 por cada 1.000 correos de 0,2 MB) y exige un dominio propio verificado para usuarios reales.
          Fuentes: Microsoft Learn y la página de precios de Azure, consultadas el 29-nov-2026; el importe de SignalR
          Standard es de fuente secundaria (2022) y queda por verificar. Detalle:
          <span class="font-mono text-slate-400">docs/plan-de-negocio/03-verificacion-tecnica-backend.md §6</span>.
        </p>
      </div>
    </div>
  `
})
export class CostTableComponent {
  users = input(300);

  services = computed<AzureService[]>(() => [
    {
      name: 'Azure App Service',
      tier: this.users() <= 100 ? 'B2 Basic' : this.users() <= 500 ? 'P1v3' : 'P2v3',
      icon: '⚙️',
      baseCost: 55,
      scaledCost: this.users() <= 100 ? 55 : this.users() <= 500 ? 140 : 260,
      description: 'Backend: API del marketplace (ASP.NET Core .NET)',
      category: 'compute'
    },
    {
      name: 'Azure SQL Database',
      tier: this.users() <= 100 ? 'S1 Standard' : this.users() <= 500 ? 'S3 Standard' : 'GP Gen5',
      icon: '🗄️',
      baseCost: 28,
      scaledCost: this.users() <= 100 ? 28 : this.users() <= 500 ? 70 : 180,
      description: 'Catálogo, pedidos, artesanos, soporte y auditoría',
      category: 'data'
    },
    {
      name: 'Azure Blob Storage',
      tier: 'LRS Standard',
      icon: '📦',
      baseCost: 6,
      scaledCost: Math.max(6, Math.round(this.users() * 0.04)),
      description: 'Fotos de productos, libros, artesanías',
      category: 'data'
    },
    {
      name: 'Azure Static Web Apps',
      tier: this.users() <= 100 ? 'Free' : 'Standard',
      icon: '🌐',
      baseCost: this.users() <= 100 ? 0 : 9,
      scaledCost: this.users() <= 100 ? 0 : 9,
      description: 'Hosting del front Angular: SSL, CDN y distribución global incluidos',
      category: 'delivery'
    },
    {
      name: 'Azure SignalR Service',
      tier: 'Standard (1 unidad)',
      icon: '🔔',
      baseCost: 49,
      scaledCost: 49,
      description: 'Avisos en tiempo real (campana). 1 unidad = 1.000 conexiones simultáneas; Free (20) solo en desarrollo',
      category: 'messaging',
      objetivo: true
    },
    {
      name: 'Azure Communication Services · Correo',
      tier: 'Pago por uso',
      icon: '✉️',
      baseCost: 0,
      scaledCost: 0,
      variable: 'por uso · sin volumen estimado',
      description: 'Correo transaccional: USD 0,00025 por correo + USD 0,00012 por MB. Requiere dominio propio',
      category: 'messaging',
      objetivo: true
    },
  ]);

  baseTotal = computed(() => this.services().reduce((sum, s) => sum + s.baseCost, 0));
  scaledTotal = computed(() => this.services().reduce((sum, s) => sum + s.scaledCost, 0));

  tierClass(category: string): string {
    const map: Record<string, string> = {
      compute: 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/25',
      data: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25',
      delivery: 'bg-amber-500/15 text-amber-400 border border-amber-500/25',
      security: 'bg-rose-500/15 text-rose-400 border border-rose-500/25',
      messaging: 'bg-violet-500/15 text-violet-400 border border-violet-500/25',
    };
    return map[category] ?? 'bg-slate-100 text-slate-600 border border-slate-200';
  }
}
