import { Options } from "src/app/core/components/interfaces/OptionsTable.interface";
import { Category, Unit } from "../../inventories/interfaces/products.interface";
import { Provider } from "./provider.interface";

export interface InputConfig {
    searchForCode: boolean,
    viewCardProducts: boolean,
    printAfter: boolean,
    clearInputAfterProductSearch: boolean,
    viewMoneyButtons: boolean,
    printRoll?: boolean,
    printHalfPage?: boolean
}

export interface NewInputForm {
    input_data:    InputData;
    input_details: InputDetail[];
}

export interface InputData {
    cashbox_type?:   'CHICA' | 'MAYOR';
    id_cashbox_account?: number | null;
    date_voucher:    string;
    type:            string;
    type_payment:    string;
    type_registry:   string;
    registry_number: string;
    account_input:   string;
    comments:        string;
    discount:        number;
    sumas:           number;
    total:           number;
    is_paid:         string;
    id_scales:       number;
    id_storage:      number;
    id_provider:     number;
    id_bank:         number;
    id_sucursal:     number;
    status:          string;
    pay_to_credit:   boolean;
    on_account:      number;
    number_transaction?: string;
    payment_voucher?: string;
}

export interface InputDetail {
    quantity:   number;
    cost:       number;
    total:      number;
    id_product: number;
    status:     string;
}

//** GET ALL INPUTS */
export interface GetAllInputs {
    ok:     boolean;
    inputs: Inputs;
}

export interface GetOneInput {
    ok:     boolean;
    input:  Input;
}
export interface Inputs {
    previousPage: number | null;
    currentPage:  number;
    nextPage:     number | null;
    total:        number;
    total_all?:   number;
    per_page:     number;
    from:         number;
    to:           number;
    data:         Input[];
    totals:       Totals;
}
interface Totals {
    totalInput: number,
    totalQuantity: number,
    total_amount?: number,
    kg_quantity?: number,
    kg_total?: number,
    kg_purchase_price?: number | null,
}
export interface Input {
    id:              number;
    cod:             string;
    date_voucher:    string;
    type:            string;
    type_payment:    string;
    type_registry:   string;
    registry_number: string;
    account_input:   null | string;
    comments:        null | string;
    sumas:           string;
    discount:        string;
    total:           string;
    is_paid:         string;
    id_scales:       number;
    id_storage:      number;
    id_provider:     number;
    id_bank:         null;
    id_user:         number;
    id_sucursal:     number;
    status:          string;
    createdAt:       string;
    updatedAt:       string;
    sucursal:        Sucursal;
    storage:         Storage;
    bank:            Bank;
    accounts_payable:AccountsPayable;
    provider:        Provider;
    scale:           Scale;
    user:            User;
    detailsInput:    DetailsInput[];
    options?:        Options[];
    totalQuantity:   number;
    referral_sources: string;
    old_customer:     boolean;
    with_pickup:      boolean;
    number_transaction?: string;
    payment_voucher?: string;
}

export interface DetailsInput {
    quantity:        string;
    cost:            string;
    total:           string;
    expiration_date: null;
    profit_margin:   null;
    product:         Product;
}

export interface Product {
    id: number;
    cod:           string;
    name:          string;
    description:   string;
    costo:         string;
    inventariable: boolean;
    category:      Category;
    unit:          Unit;
    img:           string;
}

export interface Scale {
    name: string;
}
export interface Sucursal {
    name: string;
}
export interface Storage {
    name: string;
}
export interface User {
    full_names:      string;
    number_document: string;
}

export interface Bank {
    id:        string;
    name:      string;
    status:    string;
    createdAt: string;
    updatedAt: string;
}
export interface AccountsPayable {
    id:             number;
    cod:            string;
    date_credit:    string;
    description:    string;
    id_input:       number;
    id_provider:    number;
    monto_abonado:  number;
    monto_restante: number;
    status:         boolean;
    status_account: string;
    total:          number;
    createdAt:      string;
    updatedAt:      string;
    abonosAccountsPayable: AbonosAccountsPayable[];
}

interface AbonosAccountsPayable {
    id:                 number;
    date_abono:         string
    id_account_payable: number;
    monto_abono:        number;
    id_user:            number;
    restante_credito:   number;
    status:             boolean;
    total_abonado:      number;
    createdAt:          string;
    updatedAt:          string;
}

//** Form Search */
export interface FormSearchInputs {
    type?: string;
    query?: string;
    entity_type?: string;
    id_commercial_user?: string;
    status:           string;
    type_pay:         string;
    id_storage:       string;
    id_sucursal:      string;
    filterBy:         string;
    date1:            string;
    date2:            string;
    type_registry:    string;
    id_provider:      string;
    referral_sources: string
    id_type_provider: string;
    old_customer: string;
    with_pickup: string;
    category_ids?: string;
    id_products?: string;
    report_filters?: string;
}
