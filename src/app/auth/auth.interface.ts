export interface Auth {
    ok:    boolean;
    user:  User;
    token: string;
    company: Company;
}

export interface User {
    id:                number;
    full_names:        string;
    number_document:   string;
    cellphone:         number;
    sex:               string;
    photo:             string;
    position:          string;
    email:             string;
    role:              string;
    status:            boolean;
    assign_permission: AssignPermission[];
    assign_shift:      AssignShift[];
    assign_sucursales: AssignSucursales[];
}

interface Company {
    decimals: number;
    quantity_decimals?: number | null;
    price_decimals?: number | null;
    money_decimals?: number | null;
}

export interface AssignPermission {
    id:      number;
    module:  string;
    view:    boolean;
    create:  boolean;
    update:  boolean;
    delete:  boolean;
    reports: boolean;
    status?: boolean;
    allowed_category_types?: string[];
}

export interface AssignShift {
    id:          number;
    number_day?: number;
    day:         string;
    hour_start:  string;
    hour_end:    string;
    status?:     boolean;
}

export interface AssignSucursales {
    id:          number;
    id_sucursal: number;
}

export interface FormAuth {
    email:    string;
    password: string;
    session_action?: 'resume' | 'replace';
}
