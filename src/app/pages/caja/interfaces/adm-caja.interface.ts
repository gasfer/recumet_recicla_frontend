export interface GetAllTotalesMovements {
    ok?:                       boolean;
    id_caja_small:            number;
    total_ingresos:           number | null;
    total_gastos:             number | null;
    total_ingresos_transferencia: number;
    total_gastos_transferencia: number;
    total_ventas_efectivo: number;
    total_ventas_transferencia: number;
    total_compras_efectivo: number;
    total_compras_transferencia: number;
    total_pagos_dia: number;
    total_pagos_dia_transferencia: number;
    total_pagos_atrasados: number;
    total_pagos_atrasados_transferencia: number;
    saldo_transferencia: number;
    total_transferencia: number;
    monto_apertura:           number;
    monto_apertura_mas_saldo: number;
    saldo:                    number;
    ingresos:                 Detail[];
    gastos:                   Detail[];
    amounts_by_currency?: CurrencyMovementSummary[];
    expense_summary?: ExpenseSummaryRow[];
}

export interface ExpenseSummaryRow {
    register_type: string;
    category: string;
    subcategory: string;
    currency: string;
    cash_amount: number;
    digital_amount: number;
    total: number;
    count: number;
}

export interface CurrencyMovementSummary {
    currency: string;
    total_ingresos: number;
    total_gastos: number;
    total_ventas_efectivo: number;
    total_ventas_transferencia: number;
    total_compras_efectivo: number;
    total_compras_transferencia: number;
    total_pagos_dia: number;
    total_pagos_dia_transferencia: number;
    total_pagos_atrasados: number;
    total_pagos_atrasados_transferencia: number;
    total_ingresos_transferencia: number;
    total_gastos_transferencia: number;
    saldo: number;
    saldo_transferencia: number;
    monto_apertura: number;
    apertura_transferencia: number;
    monto_apertura_mas_saldo: number;
    total_transferencia: number;
}

export interface Detail {
    id_user?: number | null;
    registeredBy?: { id: number; full_names: string } | null;
    id:              number;
    id_caja_small:   number;
    date:            string;
    type:            string;
    type_payment:    string;
    id_bank:         null | number;
    account_payment: null | number;
    account?: { id: number; name: string; currency: string; type: string } | null;
    monto:           string;
    description:     string;
    status:          boolean;
    createdAt:       string;
    updatedAt:       string;
}


export interface FormNewDetail {
    type:         string;
    type_payment: string;
    description:  string;
    monto:        number;
    id_sucursal:  number;
}
