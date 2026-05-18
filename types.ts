
export interface PropertyInfo {
  ownerName: string;
  contact: string;
  location: string;
}

export type GestationOutcome =
  | 'Nascimento'
  | 'Aborto'
  | 'Natimorto Total'
  | 'Reabsorção'
  | 'Falso Cio'
  | 'Retorno ao Cio';

export interface PigletRecord {
  id: string; // Internal unique ID
  producerId: string; // Mandatory link to producer
  cycleId: string; // Link to cycle
  sowId: string; // Link to sow
  boarId: string; // Link to boar breed/id
  birthDate: string; // Date of birth
  pigletId: string; // User-facing ID (auto-generated or manual)
  earTag?: string;
  sex: 'M' | 'F';
  birthWeight: number;
  condition: 'Vivo' | 'Natimorto' | 'Mumificado' | 'Fraco' | 'Esmagamento';
  birthOrder: number;
  type: 'Puro' | 'Cruzado';
  observations?: string;
  // Growth fields
  weight7Days?: number;
  weight21Days?: number;
  weaningWeight?: number;
  weaningDate?: string;
  // Destination
  destination?: 'Reposição' | 'Engorda' | 'Venda' | 'Óbito';
  deathReason?: string;
  feedConversion?: number;
}

export interface FarrowingRecord {
  id?: string;
  cycleId?: string; // Ref ciclo
  sowId?: string; // Ref matriz
  outcome: GestationOutcome;
  actualDate: string;

  // Dados de leitegada (agregado)
  litterId?: string; // ID da leitegada
  totalBorn?: number;
  bornAlive?: number;
  stillborn?: number;
  mummified?: number;
  crushed?: number;
  avgWeight?: number;

  piglets?: PigletRecord[];

  // Aborto
  gestationalAge?: number;
  possibleCause?: string;
  sanitaryObservations?: string;

  // Desmame
  weaningDate?: string;
  weanedCount?: number;
  avgWeaningWeight?: number;
  observations?: string;
}

// Representa a linha da Tabela Leitões (Leitegada) solicitada
export interface LitterDatabaseRecord {
  id: string; // ID da leitegada
  sowId: string; // ID da matriz
  farrowingDate: string; // Data do parto
  totalBorn: number; // Total nascidos
  totalWeaned: number; // Total desmamados
  avgWeaningWeight: number; // Peso médio desmame
}

export interface SowHistorySummary {
  totalParity: number;
  avgBornAlive: number;
  totalWeaned: number;
  avgWeaningWeight: number;
  avgInterparturitionInterval: number; // IEP em dias
  lastOutcome: GestationOutcome;
  fertilityRate: number;
}

export interface SowData {
  id: string; // ID da matriz
  earTag?: string; // Nº do brinco
  producerId: string;
  breed: string; // Raça
  category: 'Nulípara' | 'Primípara' | 'Multípara'; // Categoria
  birthDate?: string; // Data de nascimento
  status?: 'Gestante' | 'Vazia' | 'Lactante' | 'Em cio' | 'Desmamada'; // Status atual
  lastFarrowingDate?: string; // Data do último parto
  lastWeaningDate?: string; // Data do último desmame
  lastHeatDate?: string; // Data do último cio

  // Campos pré-existentes / relacionados
  boarBreed: string;
  parity?: number;
  farrowing?: FarrowingRecord;
  history?: FarrowingRecord[]; // Histórico de ciclos passados
}

export interface ReceiptItem {
  quantity: number;
  unitPrice: number;
}

export interface SemenReceiptItem extends ReceiptItem {
  breed: string;
}

export interface ReceiptData {
  hormone: ReceiptItem;
  semen: ReceiptItem;
  semenItems?: SemenReceiptItem[];
  procedureIA: ReceiptItem;
  transport: ReceiptItem;
  labor: ReceiptItem;
  boarBreedObs?: string;
  locationAndDate?: string;
  observations?: string;
}

export interface PricingSettings {
  hormonePerSow: number;
  laborPerService: number;
  semenMaternal: number;
  semenFinalizador: number;
}

export interface AppSettings {
  gestationDays: number;
  heatIntervalMin: number; // 4 dias
  heatIntervalMax: number; // 7 dias
  estrousCycleDays: number; // 21 dias
  availableHormones: string[];
  sowBreeds: string[];
  boarBreeds: string[];
  alertDaysAdvance: number;
  pricing: PricingSettings;
  webhookUrl?: string; // URL do Make.com ou Zapier para envio automático
}

export interface BoarData {
  id: string;
  producerId: string; // Mandatory link to producer
  breed: string;
  // Traceability info linked to this specific boar
  companyName?: string;
  batch?: string;
  collectionDate?: string;
  utilityDate?: string;
}

export interface Producer {
  id: string;
  name: string;
  farmName?: string;
  contact: string;
  email?: string;
  location: string;
  island?: string;
  municipality?: string;
  coordinates?: string;
  productionSystem: 'Intensivo' | 'Semi-intensivo' | 'Extensivo';
  installedCapacity?: number;
  technicalNotes?: string;
  registrationPhase: 'Inscrição' | 'Ativo';
  technicianName?: string;
  sows: SowData[];
  boars: BoarData[];
}

export interface ServiceItem {
  id: string;
  description: string;
  price: number;
  quantity: number;
  total: number;
  category: 'individual' | 'pacote' | 'plano' | 'deslocacao';
}

export interface ServiceReceipt {
  id: string;
  producerId: string;
  producerName: string;
  date: string;
  items: ServiceItem[];
  transportCost: number;
  totalAmount: number;
  notes?: string;
  status: 'pendente' | 'pago';
}

export interface AppState {
  producers: Producer[];
  activeProducerId: string | null;
  property: PropertyInfo;
  cycles: ReproductiveCycle[];
  serviceReceipts?: ServiceReceipt[];
  settings: AppSettings;
}

export interface SemenTraceability {
  companyName?: string;
  boarId?: string;
  batch?: string;
  collectionDate?: string;
  utilityDate?: string;
}

// Interface que espelha as informações de "resultado" dentro de um ciclo
export interface CycleSowResult {
  sowId: string;
  heatDate?: string;
  inseminationDate?: string;
  inseminationType?: string;
  pregnancyDiag?: 'Positivo' | 'Negativo' | 'Pendente';
  outcome?: 'Prenhe' | 'Vazia' | 'Aborto';
  farrowingDate?: string;
  bornAlive?: number;
  stillborn?: number;
  weanedCount?: number;
}

export interface ReproductiveCycle {
  id: string;
  producerId: string; // Mandatory link to producer
  startDate: string;
  hormoneType: string;
  inseminationType: 'IA Cervical' | 'IA Pós-Cervical' | 'Monta Natural' | 'IA Dose Dupla';
  sows: SowData[];
  inseminationDate: string;
  actualInseminationDate?: string;
  dueDate: string;
  property: PropertyInfo;
  observations?: string;
  receipt?: ReceiptData;
  semenTraceability?: SemenTraceability;
  semenTraceabilityMap?: Record<string, SemenTraceability>; // Mapeamento Raça -> Dados de Rastreabilidade
  status: 'active' | 'completed';

  // Tabela Ciclos Reprodutivos (Detalhamento)
  sowResults?: Record<string, CycleSowResult>;
}

export interface Technician {
  id: string;
  name: string;
  email: string;
  password?: string; // Somente para cadastro/login
  role: 'admin' | 'técnico';
  createdAt: string;
}

export interface AuthState {
  user: Technician | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}
