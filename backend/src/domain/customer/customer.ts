export interface CustomerInput {
  readonly fullName: string;
  readonly email: string;
  readonly phone: string;
}

export interface Customer extends CustomerInput {
  readonly id: string;
}
