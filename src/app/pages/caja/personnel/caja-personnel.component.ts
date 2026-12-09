import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { SucursalesService } from 'src/app/pages/managements/services/sucursales.service';
import { Sucursal } from 'src/app/pages/managements/interfaces/sucursales.interface';
import { ValidatorsService } from 'src/app/services/validators.service';
import { CajaPlantPersonnel, CajaPlantPersonnelPayload, CajaService } from '../services/caja.service';
import Swal from 'sweetalert2';

type PersonRow = { name: string; age: number | null };
type CompanyFamilyRow = { name: string; job_title: string };

@Component({
  selector: 'app-caja-personnel',
  templateUrl: './caja-personnel.component.html',
  styleUrls: ['./caja-personnel.component.scss'],
})
export class CajaPersonnelComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly sucursalesService = inject(SucursalesService);
  readonly validatorsService = inject(ValidatorsService);
  private readonly cajaService = inject(CajaService);

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly showEditor = signal(false);
  readonly showDetail = signal(false);
  readonly selected = signal<CajaPlantPersonnel | null>(null);
  readonly people = signal<CajaPlantPersonnel[]>([]);
  readonly branches = signal<Sucursal[]>([]);
  readonly page = signal({ current: 1, limit: 25, total: 0, pages: 0 });
  readonly children = signal<PersonRow[]>([{ name: '', age: null }]);
  readonly family = signal<CompanyFamilyRow[]>([{ name: '', job_title: '' }]);
  readonly checklist = signal<string[]>([]);
  search = '';
  status: 'ACTIVE' | 'INACTIVE' = 'ACTIVE';
  branchId = 0;
  selectedBranchIds: number[] = [];
  editingId: number | null = null;

  readonly documentItems = [
    'Dos fotografías 4x4, fondo rojo', 'Certificado de antecedentes penales',
    'Currículum documentado y certificados de trabajo', 'Fotocopia de garantía real del inmueble',
    'Fotocopia de CI del garante', 'Factura de luz del inmueble en garantía',
    'Carta de autorización del garante', 'Croquis del domicilio de la garantía',
    'Fotocopia de CI del postulante', 'Factura de luz del postulante',
    'Comprobante adicional de servicio básico', 'Croquis del domicilio actual',
    'Dos números de referencia para emergencias',
  ];

  readonly form = this.fb.group({
    full_name: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(160)]],
    ci: ['', [Validators.required, Validators.maxLength(32), Validators.pattern(/^[a-zA-Z0-9][a-zA-Z0-9./ -]{2,31}$/)]],
    cellphone: ['', [Validators.required, Validators.maxLength(24), Validators.pattern(/^\+?[0-9][0-9 ()-]{6,22}$/)]],
    record_number: [''], registration_date: [this.today()], birth_date: [''], nationality: [''],
    corporate_phone: [''], home_phone: [''], marital_status: [''], email: ['', [Validators.email]], corporate_email: ['', [Validators.email]],
    address: [''], city: [''], province: [''], zone: [''],
    has_children: [false], has_company_family: [false], emergency_name: [''], emergency_phone: [''], emergency_relationship: [''], emergency2_name: [''], emergency2_phone: [''],
    profession: [''], academic_institution: [''], graduation_year: [''], studying: [false], study_nationality: [''],
    general_experience_years: [null as number | null], specific_experience_years: [null as number | null],
    hire_date: [''], retirement_date: [''], job_title: [''], area: [''], salary: [null as number | null], contract_type: [''],
    bank_account: [''], bank_name: [''], guarantor_name: [''], guarantor_ci: [''], guarantor_address: [''], guarantor_phone: [''], observations: [''],
  });

  ngOnInit(): void {
    this.loadBranches();
  }

  private today(): string { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }

  private loadBranches(): void {
    this.sucursalesService.getAllAndSearch(1, 500, true).subscribe({
      next: response => {
        const all: Sucursal[] = response.sucursales.data || [];
        const user = this.validatorsService.user();
        const allowed = ['ADMINISTRADOR', 'DESARROLLADOR'].includes(user?.role || '')
          ? all : all.filter(branch => user?.assign_sucursales?.some(assignment => assignment.id_sucursal === branch.id));
        this.branches.set(allowed);
        const activeBranch = this.validatorsService.id_sucursal();
        this.branchId = allowed.some(branch => branch.id === activeBranch) ? activeBranch : (allowed[0]?.id || 0);
        this.loadPeople();
      },
      error: () => Swal.fire({ title: 'No se cargaron las sucursales', text: 'No fue posible preparar los filtros de personal.', icon: 'warning' }),
    });
  }

  loadPeople(page = 1): void {
    if (!this.branchId) { this.people.set([]); return; }
    this.loading.set(true);
    this.cajaService.getCajaPersonnelPage({ id_sucursal: this.branchId, page, limit: this.page().limit, search: this.search.trim() || undefined, status: this.status }).subscribe({
      next: response => { this.people.set(response.personnel || []); this.page.set(response.page); this.loading.set(false); },
      error: error => { this.people.set([]); this.loading.set(false); Swal.fire({ title: 'No se pudo cargar el personal', text: error?.error?.errors?.[0]?.msg || 'Revisa tus permisos e intenta nuevamente.', icon: 'error' }); },
    });
  }

  openNew(): void {
    this.editingId = null;
    this.selected.set(null);
    this.selectedBranchIds = this.branchId ? [this.branchId] : [];
    this.form.reset({ registration_date: this.today(), has_children: false, has_company_family: false, studying: false });
    this.form.patchValue({ full_name: '', ci: '', cellphone: '', birth_date: '', nationality: '', corporate_phone: '', home_phone: '', marital_status: '', email: '', corporate_email: '', address: '', city: '', province: '', zone: '', emergency_name: '', emergency_phone: '', emergency_relationship: '', emergency2_name: '', emergency2_phone: '', profession: '', academic_institution: '', graduation_year: '', study_nationality: '', hire_date: '', retirement_date: '', job_title: '', area: '', contract_type: '', bank_account: '', bank_name: '', guarantor_name: '', guarantor_ci: '', guarantor_address: '', guarantor_phone: '', observations: '' });
    this.children.set([{ name: '', age: null }]); this.family.set([{ name: '', job_title: '' }]); this.checklist.set([]);
    this.showEditor.set(true);
  }

  openEdit(person: CajaPlantPersonnel): void {
    this.editingId = person.id;
    this.selected.set(person);
    this.selectedBranchIds = (person.branches || []).map(branch => branch.id);
    this.form.reset();
    const { branches, ...fields } = person;
    this.form.patchValue(fields as any);
    this.children.set(person.children?.length ? person.children : [{ name: '', age: null }]);
    this.family.set(person.company_family?.length ? person.company_family : [{ name: '', job_title: '' }]);
    this.checklist.set(person.document_checklist || []);
    this.showEditor.set(true);
  }

  addChild(): void { if (this.children().length < 5) this.children.update(rows => [...rows, { name: '', age: null }]); }
  removeChild(index: number): void { this.children.update(rows => rows.filter((_, i) => i !== index)); }
  updateChild(index: number, key: keyof PersonRow, value: string): void { this.children.update(rows => rows.map((row, i) => i === index ? { ...row, [key]: key === 'age' ? (value === '' ? null : Number(value)) : value } : row)); }
  updateFamily(index: number, key: keyof CompanyFamilyRow, value: string): void { this.family.update(rows => rows.map((row, i) => i === index ? { ...row, [key]: value } : row)); }
  toggleDocument(label: string, checked: boolean): void { this.checklist.update(items => checked ? [...new Set([...items, label])] : items.filter(item => item !== label)); }
  isDocumentChecked(label: string): boolean { return this.checklist().includes(label); }
  onBranchSelection(event: Event): void { this.branchId = Number((event.target as HTMLSelectElement).value); this.loadPeople(); }
  onEditBranchSelection(event: Event): void { this.selectedBranchIds = Array.from((event.target as HTMLSelectElement).selectedOptions).map(option => Number(option.value)); }

  save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    if (!this.selectedBranchIds.length) {
      Swal.fire({ title: 'Asigna una sucursal', text: 'Selecciona al menos una sucursal para esta ficha.', icon: 'info' });
      return;
    }
    const raw = this.form.getRawValue();
    const payload: CajaPlantPersonnelPayload = {
      ...raw,
      full_name: String(raw.full_name || '').trim().replace(/\s+/g, ' '), ci: String(raw.ci || '').trim().toUpperCase(), cellphone: String(raw.cellphone || '').trim(),
      branch_ids: this.selectedBranchIds,
      children: this.children().filter(row => row.name.trim()).slice(0, 5),
      company_family: this.family().filter(row => row.name.trim()).slice(0, 2),
      document_checklist: this.checklist(),
    };
    this.saving.set(true);
    const request = this.editingId ? this.cajaService.updateCajaPersonnel(this.editingId, payload) : this.cajaService.createCajaPersonnel(payload);
    request.subscribe({
      next: () => { this.saving.set(false); this.showEditor.set(false); Swal.fire({ title: this.editingId ? 'Ficha actualizada' : 'Personal registrado', icon: 'success', timer: 1800, showConfirmButton: false }); this.loadPeople(this.page().current); },
      error: error => { this.saving.set(false); Swal.fire({ title: 'No se pudo guardar', text: error?.error?.errors?.[0]?.msg || 'Revisa los datos e intenta nuevamente.', icon: 'error' }); },
    });
  }

  view(person: CajaPlantPersonnel): void {
    this.selected.set(person);
    this.showDetail.set(true);
  }

  isProfileComplete(person: CajaPlantPersonnel): boolean {
    const requiredForFile = [person.job_title, person.area, person.email, person.hire_date, person.emergency_name,
      person.emergency_phone, person.profession, person.academic_institution, person.bank_account, person.bank_name,
      person.guarantor_name, person.guarantor_ci];
    return !!person.full_name && !!person.ci && !!person.cellphone && !!person.branches?.length
      && requiredForFile.every(value => String(value ?? '').trim().length > 0);
  }

  remove(person: CajaPlantPersonnel): void {
    const dangerColor = getComputedStyle(document.documentElement).getPropertyValue('--color-danger').trim() || '#EF4444';
    Swal.fire({ title: 'Dar de baja al personal', text: `La ficha de ${person.full_name} se conservará en el historial y dejará de aparecer como responsable activo.`, icon: 'warning', showCancelButton: true, confirmButtonText: 'Dar de baja', cancelButtonText: 'Cancelar', confirmButtonColor: dangerColor }).then(result => {
      if (!result.isConfirmed) return;
      this.cajaService.deleteCajaPersonnel(person.id).subscribe({ next: () => { Swal.fire({ title: 'Personal dado de baja', icon: 'success', timer: 1700, showConfirmButton: false }); this.loadPeople(1); }, error: error => Swal.fire({ title: 'No se pudo eliminar', text: error?.error?.errors?.[0]?.msg || 'Revisa tus permisos e intenta de nuevo.', icon: 'error' }) });
    });
  }

  print(person = this.selected()): void {
    if (!person) return;
    const esc = (value: unknown) => String(value ?? '—').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));
    const field = (label: string, value: unknown) => `<div class="field"><b>${label}</b><span>${esc(value)}</span></div>`;
    const section = (title: string, content: string) => `<section><h2>${title}</h2><div class="grid">${content}</div></section>`;
    const children = (person.children || []).map((child, i) => field(`Hijo/a ${i + 1}`, `${child.name} · ${child.age ?? '—'} años`)).join('') || field('Hijos', person.has_children ? 'Declarados sin detalle' : 'No');
    const family = (person.company_family || []).map((relative, i) => field(`Familiar ${i + 1}`, `${relative.name} · ${relative.job_title}`)).join('') || field('Familiares en RECUMET', person.has_company_family ? 'Sí' : 'No');
    const docs = this.documentItems.map(item => `<li>${(person.document_checklist || []).includes(item) ? '☑' : '☐'} ${esc(item)}</li>`).join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Ficha de personal ${esc(person.full_name)}</title><style>@page{size:A4;margin:14mm}*{box-sizing:border-box}body{font:10px Arial,sans-serif;color:#172033}.head{display:flex;justify-content:space-between;border-bottom:3px solid #00B875;padding-bottom:9px;margin-bottom:12px}.brand{font-size:17px;font-weight:bold;color:#006b49}.muted{color:#64748b}.status{padding:4px 9px;border-radius:14px;background:${person.is_active ? '#dcfce7' : '#fee2e2'};color:${person.is_active ? '#166534' : '#991b1b'}}section{margin:10px 0 13px;break-inside:avoid}h2{font-size:11px;color:#006b49;border-bottom:1px solid #d7e2e8;padding:5px 0;margin:0 0 6px}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px 12px}.field{min-height:25px;border-bottom:1px dotted #d4dce3;padding:3px}.field b{display:block;font-size:8px;text-transform:uppercase;color:#64748b;margin-bottom:2px}.field span{display:block;overflow-wrap:anywhere}.wide{grid-column:1/-1}.docs{columns:2;padding-left:16px}.docs li{margin:0 0 5px}.signatures{display:flex;justify-content:space-between;margin-top:48px}.signatures div{width:40%;border-top:1px solid #475569;text-align:center;padding-top:5px}.footer{font-size:8px;color:#64748b;margin-top:10px}@media print{button{display:none}}</style></head><body><header class="head"><div><div class="brand">RECUMET ERP</div><b>FICHA DE REGISTRO DE INGRESO DEL PERSONAL</b><div class="muted">Registro ${esc(person.record_number || `PP-${String(person.id).padStart(6,'0')}`)} · Fecha ${esc(person.registration_date)}</div></div><span class="status">${person.is_active ? 'ACTIVO' : 'INACTIVO'}</span></header>${section('Datos personales', [field('Nombre completo',person.full_name),field('CI',person.ci),field('Nacimiento',person.birth_date),field('Nacionalidad',person.nationality),field('Estado civil',person.marital_status),field('Celular',person.cellphone),field('Celular corporativo',person.corporate_phone),field('Teléfono domicilio',person.home_phone),field('Correo personal',person.email),field('Correo corporativo',person.corporate_email),field('Dirección actual',person.address),field('Ciudad / Provincia / Zona',[person.city,person.province,person.zone].filter(Boolean).join(' / ')),field('Sucursales',(person.branches || []).map(b=>b.name).join(', '))].join(''))}${section('Hijos/as y familiares en RECUMET', children + family)}${section('Contactos para emergencias', [field('Contacto 1',`${person.emergency_name || '—'} · ${person.emergency_phone || '—'} · ${person.emergency_relationship || '—'}`),field('Contacto 2',`${person.emergency2_name || '—'} · ${person.emergency2_phone || '—'}`)].join(''))}${section('Información académica', [field('Título / profesión',person.profession),field('Institución',person.academic_institution),field('Año de titulación',person.graduation_year),field('Estudios en curso',person.studying ? 'Sí' : 'No'),field('Nacionalidad de estudios',person.study_nationality),field('Experiencia general (años)',person.general_experience_years),field('Experiencia específica (años)',person.specific_experience_years)].join(''))}${section('Información laboral', [field('Fecha de ingreso',person.hire_date),field('Fecha de retiro',person.retirement_date),field('Cargo',person.job_title),field('Área',person.area),field('Sueldo (Bs)',person.salary),field('Tipo de contrato',person.contract_type),field('Cuenta bancaria',person.bank_account),field('Entidad financiera',person.bank_name)].join(''))}${section('Información de la garantía', [field('Garante',person.guarantor_name),field('CI del garante',person.guarantor_ci),field('Dirección del garante',person.guarantor_address),field('Teléfono del garante',person.guarantor_phone)].join(''))}<section><h2>Verificación de documentos adjuntos</h2><ol class="docs">${docs}</ol></section>${section('Observaciones',field('Notas',person.observations || person.notes))}<div class="signatures"><div>Firma del personal</div><div>Vo. Bo. Área de RR. HH.</div></div><div class="footer">Documento generado desde RECUMET ERP · Información de uso interno</div><script>window.onload=()=>window.print()</script></body></html>`;
    const win = window.open('', '_blank');
    if (!win) { Swal.fire({ title: 'Ventana bloqueada', text: 'Permite ventanas emergentes para imprimir la ficha como PDF.', icon: 'info' }); return; }
    win.document.open(); win.document.write(html); win.document.close();
  }

  changePage(next: number): void { if (next >= 1 && next <= this.page().pages) this.loadPeople(next); }
  pageEnd(): number { return Math.min(this.page().current * this.page().limit, this.page().total); }
  pageCount(): number { return Math.max(this.page().pages, 1); }
  personAddress(person: CajaPlantPersonnel): string { return [person.address, person.zone, person.city, person.province].filter(Boolean).join(', ') || '—'; }
  branchNames(person: CajaPlantPersonnel): string { return (person.branches || []).map(branch => branch.name).join(', ') || '—'; }
  can(action: 'view'|'create'|'update'|'delete'): boolean {
    const role = this.validatorsService.user()?.role;
    if (role === 'ADMINISTRADOR' || role === 'LIQUIDACION_CAJA') return true;
    return ['CAJA', 'CAJA_CHICA', 'CAJA CHICA', 'CAJA_MAYOR'].some(module => this.validatorsService.withPermission(module, action));
  }
}
