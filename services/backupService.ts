import { supabase } from '../lib/supabase';
import { AppState } from '../types';

/**
 * Serviço de Backup - Cria backups automáticos dos dados
 * Permite restaurar dados em caso de perda ou deleção acidental
 */

interface BackupData {
    timestamp: string;
    version: string;
    data: AppState;
}

/**
 * Cria um backup manual dos dados
 */
export const createManualBackup = async (
    backupName: string,
    appState: AppState,
    description?: string
): Promise<boolean> => {
    try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (!sessionData.session?.user.id) {
            console.error('❌ Usuário não autenticado para backup');
            return false;
        }

        const backupData: BackupData = {
            timestamp: new Date().toISOString(),
            version: '1.0.0',
            data: appState,
        };

        const { error } = await supabase
            .from('data_backups')
            .insert({
                user_id: sessionData.session.user.id,
                backup_name: backupName,
                backup_data: backupData,
                description: description || '',
                size_bytes: JSON.stringify(backupData).length,
            });

        if (error) {
            console.error('❌ Erro ao criar backup:', error);
            return false;
        }

        console.log('✅ Backup criado com sucesso:', backupName);
        return true;
    } catch (error) {
        console.error('❌ Erro ao criar backup:', error);
        return false;
    }
};

/**
 * Lista todos os backups disponíveis
 */
export const listBackups = async () => {
    try {
        const { data, error } = await supabase
            .from('data_backups')
            .select('*')
            .order('backup_date', { ascending: false })
            .limit(50);

        if (error) throw error;
        return data || [];
    } catch (error) {
        console.error('❌ Erro ao listar backups:', error);
        return [];
    }
};

/**
 * Restaura dados de um backup anterior
 */
export const restoreBackup = async (backupId: string): Promise<AppState | null> => {
    try {
        const { data, error } = await supabase
            .from('data_backups')
            .select('backup_data')
            .eq('id', backupId)
            .single();

        if (error) throw error;

        const backupData = data?.backup_data as BackupData;
        console.log('✅ Backup restaurado:', backupData.timestamp);
        return backupData.data;
    } catch (error) {
        console.error('❌ Erro ao restaurar backup:', error);
        return null;
    }
};

/**
 * Deleta um backup antigo
 */
export const deleteBackup = async (backupId: string): Promise<boolean> => {
    try {
        const { error } = await supabase
            .from('data_backups')
            .delete()
            .eq('id', backupId);

        if (error) throw error;
        console.log('✅ Backup deletado');
        return true;
    } catch (error) {
        console.error('❌ Erro ao deletar backup:', error);
        return false;
    }
};

/**
 * Faz backup automático diário
 * Chame isso quando o app iniciar ou periodicamente
 */
export const setupAutomaticBackups = (appState: AppState) => {
    // Verifica se já fez backup hoje
    const lastBackupDate = localStorage.getItem('progene_last_backup_date');
    const today = new Date().toDateString();

    if (lastBackupDate !== today) {
        console.log('📦 Fazendo backup automático...');
        createManualBackup(
            `Backup Automático - ${today}`,
            appState,
            'Backup automático criado pelo sistema'
        ).then((success) => {
            if (success) {
                localStorage.setItem('progene_last_backup_date', today);
                // Limpar backups antigos (manter apenas últimos 30)
                cleanupOldBackups();
            }
        });
    }
};

/**
 * Remove backups antigos para economizar espaço
 * Mantém apenas os últimos 30 backups
 */
export const cleanupOldBackups = async () => {
    try {
        const allBackups = await listBackups();

        if (allBackups.length > 30) {
            const backupsToDelete = allBackups.slice(30); // Pega os mais antigos
            
            for (const backup of backupsToDelete) {
                await deleteBackup(backup.id);
            }
            
            console.log(`🧹 Limpeza executada - ${backupsToDelete.length} backups antigos removidos`);
        }
    } catch (error) {
        console.error('❌ Erro ao limpar backups antigos:', error);
    }
};

/**
 * Exporta dados para arquivo JSON (para backup local)
 */
export const exportDataAsJSON = (appState: AppState, fileName: string = 'progene-backup.json') => {
    try {
        const dataStr = JSON.stringify(appState, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        console.log('✅ Dados exportados:', fileName);
    } catch (error) {
        console.error('❌ Erro ao exportar dados:', error);
    }
};

/**
 * Importa dados de um arquivo JSON
 */
export const importDataFromJSON = (file: File): Promise<AppState | null> => {
    return new Promise((resolve) => {
        const reader = new FileReader();
        
        reader.onload = (event) => {
            try {
                const data = JSON.parse(event.target?.result as string) as AppState;
                console.log('✅ Dados importados com sucesso');
                resolve(data);
            } catch (error) {
                console.error('❌ Erro ao importar JSON:', error);
                resolve(null);
            }
        };
        
        reader.readAsText(file);
    });
};

/**
 * Visualiza o histórico de auditoria de uma tabela
 */
export const getAuditHistory = async (
    tableName: string,
    recordId: string,
    limit: number = 50
) => {
    try {
        const { data, error } = await supabase
            .from('audit_logs')
            .select('*')
            .eq('table_name', tableName)
            .eq('record_id', recordId)
            .order('created_at', { ascending: false })
            .limit(limit);

        if (error) throw error;
        return data || [];
    } catch (error) {
        console.error('❌ Erro ao obter histórico de auditoria:', error);
        return [];
    }
};

/**
 * Restaura um registro para um estado anterior
 */
export const restoreRecordToVersion = async (
    auditLogId: string,
    tableName: string
): Promise<boolean> => {
    try {
        const { data: auditLog, error: auditError } = await supabase
            .from('audit_logs')
            .select('old_data, record_id')
            .eq('id', auditLogId)
            .single();

        if (auditError) throw auditError;

        if (!auditLog?.old_data) {
            console.warn('⚠️ Nenhum dado anterior disponível para restaurar');
            return false;
        }

        // Restaura o registro
        const { error: updateError } = await supabase
            .from(tableName)
            .update(auditLog.old_data)
            .eq('id', auditLog.record_id);

        if (updateError) throw updateError;

        console.log('✅ Registro restaurado para versão anterior');
        return true;
    } catch (error) {
        console.error('❌ Erro ao restaurar registro:', error);
        return false;
    }
};
