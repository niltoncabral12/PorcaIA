import { ReproductiveCycle, Producer } from '../types';

export const sendCycleToWebhook = async (webhookUrl: string, cycle: ReproductiveCycle, producers: Producer[]) => {
    if (!webhookUrl) return;

    try {
        const producer = producers.find(p => p.id === cycle.producerId);
        
        // Formatar os dados para que a Planilha/Zapier consiga ler facilmente
        const payload = {
            evento: 'NOVO_CICLO_SALVO',
            data_envio: new Date().toISOString(),
            ciclo_id: cycle.id,
            produtor_nome: producer?.name || 'Desconhecido',
            produtor_localidade: producer?.location || 'Desconhecida',
            data_inicio: cycle.startDate,
            tipo_inseminacao: cycle.inseminationType,
            hormonio_usado: cycle.hormoneType,
            quantidade_porcas: cycle.sows.length,
            status: cycle.status,
            // Sumário de resultados se houver
            detalhes_porcas: cycle.sows.map(sow => ({
                brinco: sow.earTag || sow.id,
                raca: sow.breed,
                resultado: sow.farrowing?.outcome || 'Pendente',
                nascidos_vivos: sow.farrowing?.bornAlive || 0,
                natimortos: sow.farrowing?.stillborn || 0,
                mumificados: sow.farrowing?.mummified || 0
            }))
        };

        await fetch(webhookUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
        });
        
        console.log('✅ Dados enviados para o Webhook com sucesso!');
    } catch (error) {
        console.error('❌ Erro ao enviar para o Webhook:', error);
    }
};
