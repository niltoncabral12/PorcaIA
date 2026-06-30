import { supabase } from '../lib/supabase';
import { AppState } from '../types';

/**
 * Serviço de Backup para Supabase GRATUITO
 * 
 * Como o plano gratuito não permite PITR (7 dias),
 * implementamos backups automáticos exportados para arquivo
 */

interface BackupData {
    timestamp: string;
    version: string;
    data: AppState;
    userId: string;
}

/**
 * SOLUÇÃO 1: Export automático para JSON
 * Roda diariamente e salva um arquivo
 */
export const createDailyJSONBackup = async (appState: AppState): Promise<boolean> => {
    try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (!sessionData.session?.user.id) return false;

        const backup: BackupData = {
            timestamp: new Date().toISOString(),
            version: '1.0.0',
            data: appState,
            userId: sessionData.session.user.id,
        };

        // Gera nome com data
        const today = new Date();
        const dateStr = today.toISOString().split('T')[0];
        const fileName = `progene-backup-${dateStr}-${today.getTime()}.json`;

        // Cria blob e faz download
        const dataStr = JSON.stringify(backup, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);

        // Cria link e força download
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        console.log('✅ Backup JSON criado:', fileName);
        
        // Marca que fez backup hoje
        localStorage.setItem('progene_last_backup_date', dateStr);
        return true;
    } catch (error) {
        console.error('❌ Erro ao criar backup JSON:', error);
        return false;
    }
};

/**
 * SOLUÇÃO 2: Armazena backup na tabela app_state como fallback
 * (Usa pouco espaço, fica sincronizado)
 */
export const saveBackupToSupabase = async (appState: AppState): Promise<boolean> => {
    try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (!sessionData.session?.user.id) return false;

        // Salva um snapshot do estado como backup
        const { error } = await supabase
            .from('app_state')
            .upsert({
                id: `backup-${new Date().toISOString().split('T')[0]}`,
                user_id: sessionData.session.user.id,
                data: appState,
                updated_at: new Date().toISOString(),
            }, {
                onConflict: 'id,user_id'
            });

        if (error) throw error;
        console.log('✅ Backup salvo no Supabase');
        return true;
    } catch (error) {
        console.error('❌ Erro ao salvar backup:', error);
        return false;
    }
};

/**
 * SOLUÇÃO 3: Sincronização contínua com IndexedDB
 * (Já implementado, mas vamos reforçar)
 */
export const setupLocalBackupSync = async (appState: AppState) => {
    try {
        // Importar localforage do AppContext
        const localforage = (await import('localforage')).default;
        
        localforage.config({
            name: 'ProgeneDB',
            storeName: 'app_state',
        });

        // Salva estado completo
        await localforage.setItem('progene_backup', appState);
        
        // Salva timestamp
        localStorage.setItem('progene_last_local_backup', new Date().toISOString());
        
        console.log('✅ Backup local (IndexedDB) atualizado');
        return true;
    } catch (error) {
        console.error('❌ Erro ao fazer backup local:', error);
        return false;
    }
};

/**
 * SOLUÇÃO 4: Auditoria baseada em triggers
 * (Já implementado, registra todas as mudanças)
 */
export const getAuditHistory = async (tableName: string, recordId?: string) => {
    try {
        let query = supabase
            .from('audit_logs')
            .select('*')
            .eq('table_name', tableName)
            .order('created_at', { ascending: false });

        if (recordId) {
            query = query.eq('record_id', recordId);
        }

        const { data, error } = await query.limit(100);

        if (error) throw error;
        return data || [];
    } catch (error) {
        console.error('❌ Erro ao obter auditoria:', error);
        return [];
    }
};

/**
 * SOLUÇÃO 5: Restaura a partir de um arquivo JSON
 */
export const restoreFromJSONFile = (file: File): Promise<AppState | null> => {
    return new Promise((resolve) => {
        const reader = new FileReader();

        reader.onload = (event) => {
            try {
                const backup = JSON.parse(event.target?.result as string) as BackupData;
                console.log('✅ Backup restaurado de:', backup.timestamp);
                resolve(backup.data);
            } catch (error) {
                console.error('❌ Erro ao restaurar:', error);
                resolve(null);
            }
        };

        reader.readAsText(file);
    });
};

/**
 * SOLUÇÃO 6: Notifica quando restaurar do backup anterior
 */
export const restoreFromAuditLog = async (
    tableName: string,
    recordId: string,
    auditLogId: string
): Promise<boolean> => {
    try {
        // Busca a auditoria
        const { data, error: fetchError } = await supabase
            .from('audit_logs')
            .select('old_data')
            .eq('id', auditLogId)
            .single();

        if (fetchError || !data?.old_data) {
            console.warn('⚠️ Nenhuma versão anterior disponível');
            return false;
        }

        // Restaura o registro
        const { error: updateError } = await supabase
            .from(tableName)
            .update(data.old_data)
            .eq('id', recordId);

        if (updateError) throw updateError;

        console.log('✅ Registro restaurado de versão anterior');
        return true;
    } catch (error) {
        console.error('❌ Erro ao restaurar:', error);
        return false;
    }
};

/**
 * SCHEDULER: Setup automático
 * Chame isso quando o app inicia
 */
export const setupFreeBackupSystem = (appState: AppState) => {
    // 1. Backup diário em JSON (automático download)
    const lastJSONBackup = localStorage.getItem('progene_last_json_backup');
    const today = new Date().toDateString();

    if (lastJSONBackup !== today) {
        console.log('📦 Criando backup JSON diário...');
        createDailyJSONBackup(appState).then(() => {
            localStorage.setItem('progene_last_json_backup', today);
        });
    }

    // 2. Sincronização contínua com IndexedDB (a cada mudança)
    setupLocalBackupSync(appState);

    // 3. Salvar snapshot no Supabase (backup secundário, usando app_state)
    // Fazer isso a cada 1 hora
    const lastSupabaseBackup = localStorage.getItem('progene_last_supabase_backup');
    const lastBackupTime = lastSupabaseBackup ? parseInt(lastSupabaseBackup) : 0;
    const oneHourAgo = Date.now() - (60 * 60 * 1000);

    if (lastBackupTime < oneHourAgo) {
        console.log('☁️ Salvando backup no Supabase...');
        saveBackupToSupabase(appState).then(() => {
            localStorage.setItem('progene_last_supabase_backup', Date.now().toString());
        });
    }

    console.log('✅ Sistema de backup gratuito ativado');
};

/**
 * Função helper para verificar se precisa fazer backup
 */
export const shouldCreateBackup = (): boolean => {
    const lastBackup = localStorage.getItem('progene_last_backup_date');
    const today = new Date().toDateString();
    return lastBackup !== today;
};

/**
 * Exporta lista de backups disponíveis para download
 */
export const listLocalBackups = (): string => {
    const lastJSONBackup = localStorage.getItem('progene_last_json_backup');
    const lastLocalBackup = localStorage.getItem('progene_last_local_backup');
    const lastSupabaseBackup = localStorage.getItem('progene_last_supabase_backup');

    return `
📊 Status de Backups:
✅ JSON (Download): ${lastJSONBackup || 'Nunca'}
✅ Local (IndexedDB): ${lastLocalBackup || 'Nunca'}
✅ Supabase: ${lastSupabaseBackup ? new Date(parseInt(lastSupabaseBackup)).toLocaleString() : 'Nunca'}
    `;
};
