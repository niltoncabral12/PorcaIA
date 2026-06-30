import React, { useState, useEffect } from 'react';
import { Download, Upload, RotateCcw, Trash2, Eye, Calendar } from 'lucide-react';
import { getAuditHistory, restoreFromAuditLog, listLocalBackups } from '../services/freeBackupService';

interface AuditLogEntry {
    id: string;
    table_name: string;
    record_id: string;
    operation: string;
    old_data: any;
    new_data: any;
    changed_fields: string[];
    created_at: string;
    user_id: string;
}

interface BackupManagerProps {
    onRestore?: (data: any) => void;
}

export const BackupManager: React.FC<BackupManagerProps> = ({ onRestore }) => {
    const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
    const [selectedTable, setSelectedTable] = useState('producers');
    const [loading, setLoading] = useState(false);
    const [backupStatus, setBackupStatus] = useState('');

    const tables = ['producers', 'reproductive_cycles', 'farrowing_records', 'piglets', 'service_receipts'];

    // Carregar histórico de auditoria
    const loadAuditHistory = async () => {
        setLoading(true);
        const logs = await getAuditHistory(selectedTable);
        setAuditLogs(logs);
        setLoading(false);
    };

    useEffect(() => {
        loadAuditHistory();
        updateBackupStatus();
    }, [selectedTable]);

    const updateBackupStatus = () => {
        const status = listLocalBackups();
        setBackupStatus(status);
    };

    // Restaurar registor de um log anterior
    const handleRestore = async (log: AuditLogEntry) => {
        if (!window.confirm(`Restaurar ${log.table_name} para ${new Date(log.created_at).toLocaleString()}?`)) {
            return;
        }

        const success = await restoreFromAuditLog(log.table_name, log.record_id, log.id);
        if (success) {
            alert('✅ Registro restaurado com sucesso!');
            await loadAuditHistory();
            onRestore?.(log.old_data);
        } else {
            alert('❌ Erro ao restaurar');
        }
    };

    // Exportar para JSON
    const exportToJSON = () => {
        const data = {
            timestamp: new Date().toISOString(),
            auditLogs,
        };
        const json = JSON.stringify(data, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `audit-export-${selectedTable}-${Date.now()}.json`;
        link.click();
    };

    return (
        <div className="space-y-6 p-6 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg">
            <div className="mb-6">
                <h2 className="text-2xl font-bold text-gray-800 mb-4">🛡️ Gerenciador de Backups</h2>
                
                {/* Status */}
                <div className="bg-white rounded-lg p-4 border border-blue-200 mb-4">
                    <h3 className="font-semibold text-gray-700 mb-2">📊 Status de Backups:</h3>
                    <pre className="text-sm text-gray-600 whitespace-pre-wrap">
                        {backupStatus}
                    </pre>
                </div>

                {/* Tabela Selector */}
                <div className="flex gap-2 flex-wrap mb-4">
                    {tables.map((table) => (
                        <button
                            key={table}
                            onClick={() => setSelectedTable(table)}
                            className={`px-4 py-2 rounded-lg font-medium transition ${
                                selectedTable === table
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-white text-gray-700 border border-gray-200 hover:border-indigo-400'
                            }`}
                        >
                            {table.replace('_', ' ').toUpperCase()}
                        </button>
                    ))}
                </div>

                {/* Buttons */}
                <div className="flex gap-2 flex-wrap mb-4">
                    <button
                        onClick={loadAuditHistory}
                        disabled={loading}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg font-medium transition disabled:opacity-50"
                    >
                        <Eye className="w-4 h-4" />
                        Recarregar
                    </button>

                    <button
                        onClick={exportToJSON}
                        className="flex items-center gap-2 px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg font-medium transition"
                    >
                        <Download className="w-4 h-4" />
                        Exportar JSON
                    </button>
                </div>
            </div>

            {/* Audit Logs List */}
            <div className="bg-white rounded-lg border border-gray-200">
                <div className="px-6 py-4 border-b border-gray-200">
                    <h3 className="text-lg font-semibold text-gray-800">
                        📖 Histórico de Auditoria - {selectedTable}
                    </h3>
                    <p className="text-sm text-gray-500 mt-1">
                        Total de registros: {auditLogs.length}
                    </p>
                </div>

                <div className="overflow-x-auto">
                    {auditLogs.length === 0 ? (
                        <div className="px-6 py-8 text-center text-gray-500">
                            {loading ? 'Carregando...' : 'Nenhuma mudança registrada'}
                        </div>
                    ) : (
                        <table className="w-full">
                            <thead className="bg-gray-50 border-b border-gray-200">
                                <tr>
                                    <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Data/Hora</th>
                                    <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Operação</th>
                                    <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Campos</th>
                                    <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Ação</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {auditLogs.map((log) => (
                                    <tr key={log.id} className="hover:bg-gray-50">
                                        <td className="px-6 py-4 text-sm text-gray-700">
                                            <div className="flex items-center gap-2">
                                                <Calendar className="w-4 h-4 text-gray-400" />
                                                {new Date(log.created_at).toLocaleString('pt-BR')}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                                                log.operation === 'INSERT' ? 'bg-green-100 text-green-800' :
                                                log.operation === 'UPDATE' ? 'bg-blue-100 text-blue-800' :
                                                'bg-red-100 text-red-800'
                                            }`}>
                                                {log.operation}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-sm text-gray-600">
                                            {log.changed_fields?.length > 0 ? (
                                                <div className="flex flex-wrap gap-1">
                                                    {log.changed_fields.map((field) => (
                                                        <span key={field} className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs">
                                                            {field}
                                                        </span>
                                                    ))}
                                                </div>
                                            ) : (
                                                <span className="text-gray-400">-</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            {log.operation === 'DELETE' || log.operation === 'UPDATE' ? (
                                                <button
                                                    onClick={() => handleRestore(log)}
                                                    className="flex items-center gap-2 px-3 py-1 bg-indigo-500 hover:bg-indigo-600 text-white rounded text-sm font-medium transition"
                                                >
                                                    <RotateCcw className="w-3 h-3" />
                                                    Restaurar
                                                </button>
                                            ) : (
                                                <span className="text-gray-400 text-sm">N/A</span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {/* Info Box */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h4 className="font-semibold text-blue-900 mb-2">💡 Como Usar:</h4>
                <ul className="text-sm text-blue-800 space-y-1">
                    <li>✅ Selecione a tabela que quer recuperar</li>
                    <li>✅ Veja o histórico de mudanças</li>
                    <li>✅ Clique em "Restaurar" para voltar a uma versão anterior</li>
                    <li>✅ Use "Exportar JSON" para backup adicional</li>
                </ul>
            </div>
        </div>
    );
};
