import { Technician } from '../types';
import { supabase } from '../lib/supabase';

const STORAGE_KEY_TECHS = 'progene_technicians';
const STORAGE_KEY_SESSION = 'progene_active_session';

export const authService = {
    register: async (tech: Omit<Technician, 'id' | 'createdAt'>): Promise<{ success: boolean; message: string }> => {
        const { data, error } = await supabase.auth.signUp({
            email: tech.email,
            password: tech.password!,
            options: {
                data: {
                    name: tech.name,
                    role: tech.role
                }
            }
        });

        if (error) {
            return { success: false, message: error.message };
        }

        return { success: true, message: 'Técnico cadastrado com sucesso! Verifique seu email.' };
    },

    login: async (email: string, password: string): Promise<{ success: boolean; session?: any; message?: string }> => {
        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            return { success: false, message: error.message };
        }

        return { success: true, session: data.session };
    },

    logout: async () => {
        await supabase.auth.signOut();
    },

    getCurrentSession: async () => {
        const { data: { session } } = await supabase.auth.getSession();
        return session;
    }
};
