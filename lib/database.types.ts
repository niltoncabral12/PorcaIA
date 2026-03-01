export type Json =
    | string
    | number
    | boolean
    | null
    | { [key: string]: Json | undefined }
    | Json[]

export type Database = {
    public: {
        Tables: {
            animais: {
                Row: {
                    created_at: string | null
                    created_by: string | null
                    created_by_name: string | null
                    data_nascimento: string | null
                    id: string
                    identificacao: string
                    produtor_id: string
                    raca: string | null
                    status_reprodutivo: string | null
                }
                Insert: {
                    created_at?: string | null
                    created_by?: string | null
                    created_by_name?: string | null
                    data_nascimento?: string | null
                    id?: string
                    identificacao: string
                    produtor_id: string
                    raca?: string | null
                    status_reprodutivo?: string | null
                }
                Update: {
                    created_at?: string | null
                    created_by?: string | null
                    created_by_name?: string | null
                    data_nascimento?: string | null
                    id?: string
                    identificacao?: string
                    produtor_id?: string
                    raca?: string | null
                    status_reprodutivo?: string | null
                }
                Relationships: [
                    {
                        foreignKeyName: "animais_produtor_id_fkey"
                        columns: ["produtor_id"]
                        isOneToOne: false
                        referencedRelation: "produtores"
                        referencedColumns: ["id"]
                    },
                ]
            }
            eventos_reprodutivos: {
                Row: {
                    animal_id: string
                    created_at: string | null
                    created_by: string | null
                    created_by_name: string | null
                    data_evento: string
                    id: string
                    observacoes: string | null
                    proxima_data: string | null
                    tipo_evento: string
                }
                Insert: {
                    animal_id: string
                    created_at?: string | null
                    created_by?: string | null
                    created_by_name?: string | null
                    data_evento: string
                    id?: string
                    observacoes?: string | null
                    proxima_data?: string | null
                    tipo_evento: string
                }
                Update: {
                    animal_id?: string
                    created_at?: string | null
                    created_by?: string | null
                    created_by_name?: string | null
                    data_evento?: string
                    id?: string
                    observacoes?: string | null
                    proxima_data?: string | null
                    tipo_evento?: string
                }
                Relationships: [
                    {
                        foreignKeyName: "eventos_reprodutivos_animal_id_fkey"
                        columns: ["animal_id"]
                        isOneToOne: false
                        referencedRelation: "animais"
                        referencedColumns: ["id"]
                    },
                ]
            }
            produtores: {
                Row: {
                    contacto: string | null
                    created_at: string | null
                    created_by: string | null
                    created_by_name: string | null
                    id: string
                    localizacao: string | null
                    nome: string
                }
                Insert: {
                    contacto?: string | null
                    created_at?: string | null
                    created_by?: string | null
                    created_by_name?: string | null
                    id?: string
                    localizacao?: string | null
                    nome: string
                }
                Update: {
                    contacto?: string | null
                    created_at?: string | null
                    created_by?: string | null
                    created_by_name?: string | null
                    id?: string
                    localizacao?: string | null
                    nome?: string
                }
                Relationships: []
            }
            user_profiles: {
                Row: {
                    created_at: string | null
                    id: string
                    name: string | null
                    role: string | null
                }
                Insert: {
                    created_at?: string | null
                    id: string
                    name?: string | null
                    role?: string | null
                }
                Update: {
                    created_at?: string | null
                    id?: string
                    name?: string | null
                    role?: string | null
                }
                Relationships: []
            }
        }
        Views: {
            [_ in never]: never
        }
        Functions: {
            [_ in never]: never
        }
        Enums: {
            [_ in never]: never
        }
        CompositeTypes: {
            [_ in never]: never
        }
    }
}
