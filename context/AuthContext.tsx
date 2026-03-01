import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Technician, AuthState } from '../types';
import { authService } from '../services/authService';
import { supabase } from '../lib/supabase';

interface AuthContextType extends AuthState {
    login: (email: string, password: string) => Promise<{ success: boolean; message?: string }>;
    register: (tech: Omit<Technician, 'id' | 'createdAt'>) => Promise<{ success: boolean; message: string }>;
    logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [state, setState] = useState<AuthState>({
        user: null,
        isAuthenticated: false,
        isLoading: true,
    });

    useEffect(() => {
        // Verificar sessão inicial
        const initAuth = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (session) {
                const userTech: Technician = {
                    id: session.user.id,
                    email: session.user.email || '',
                    name: session.user.user_metadata.name || 'Usuário',
                    role: (session.user.user_metadata.role as 'admin' | 'técnico') || 'técnico',
                    password: '',
                    createdAt: session.user.created_at
                };
                setState({
                    user: userTech,
                    isAuthenticated: true,
                    isLoading: false,
                });
            } else {
                setState(prev => ({ ...prev, isLoading: false }));
            }
        };

        initAuth();

        // Ouvir mudanças na autenticação
        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
            if (session) {
                const userTech: Technician = {
                    id: session.user.id,
                    email: session.user.email || '',
                    name: session.user.user_metadata.name || 'Usuário',
                    role: (session.user.user_metadata.role as 'admin' | 'técnico') || 'técnico',
                    password: '',
                    createdAt: session.user.created_at
                };
                setState({
                    user: userTech,
                    isAuthenticated: true,
                    isLoading: false,
                });
            } else {
                setState({
                    user: null,
                    isAuthenticated: false,
                    isLoading: false,
                });
            }
        });

        return () => {
            subscription.unsubscribe();
        };
    }, []);

    const login = async (email: string, password: string) => {
        const result = await authService.login(email, password);
        if (result.success) {
            return { success: true };
        }
        return { success: false, message: result.message };
    };

    const register = async (tech: Omit<Technician, 'id' | 'createdAt'>) => {
        return await authService.register(tech);
    };

    const logout = async () => {
        await authService.logout();
    };

    return (
        <AuthContext.Provider value={{ ...state, login, register, logout }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
