import React, { useState } from 'react';
import { ReproductiveCycle } from '../types';
import { formatDate, calculateEndHormoneDate } from '../utils/dateHelpers';
import { FileText, Loader2 } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { parseISO } from 'date-fns';
import { sanitizeFilename } from '../services/pdfService';

interface Props {
  cycle: ReproductiveCycle;
}

const ReportGenerator: React.FC<Props> = ({ cycle }) => {
  const [isGenerating, setIsGenerating] = useState(false);

  const generatePDF = async () => {
    setIsGenerating(true);

    await new Promise(resolve => setTimeout(resolve, 600));

    try {
      const doc = new jsPDF();
      const margin = 15;
      const pageWidth = doc.internal.pageSize.getWidth();

      // --- CABEÇALHO ---
      doc.setFillColor(10, 37, 88);
      doc.rect(0, 0, pageWidth, 45, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(26);
      doc.setFont('helvetica', 'bold');
      doc.text('PROGENE', margin, 25);

      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.text('MELHORAMENTO GENÉTICO ANIMAL', margin, 31);

      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('RELATÓRIO TÉCNICO DE MANEJO', pageWidth - margin, 20, { align: 'right' });

      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(200, 200, 200);
      doc.text(`CICLO ID: ${cycle.id.slice(-8).toUpperCase()}`, pageWidth - margin, 26, { align: 'right' });
      doc.text(`EMISSÃO: ${formatDate(new Date())}`, pageWidth - margin, 31, { align: 'right' });

      // --- DADOS DA PROPRIEDADE ---
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('1. Informações da Propriedade', margin, 65);

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      const propertyData = [
        ['Responsável:', cycle.property.ownerName],
        ['Contato:', cycle.property.contact],
        ['Localização:', cycle.property.location]
      ];

      autoTable(doc, {
        startY: 70,
        margin: { left: margin },
        body: propertyData,
        theme: 'plain',
        styles: { fontSize: 10, cellPadding: 1 },
        columnStyles: { 0: { fontStyle: 'bold', cellWidth: 40 } }
      });

      // --- CRONOGRAMA ---
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const lastTable = (doc as any).lastAutoTable;
      const nextY = lastTable ? lastTable.finalY + 12 : 65;
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('2. Cronograma Reprodutivo', margin, nextY);

      const summaryData = [
        ['Protocolo Hormonal', cycle.hormoneType],
        ['Início Sincronização', formatDate(cycle.startDate)],
        ['Fim da Aplicação (D18)', formatDate(calculateEndHormoneDate(parseISO(cycle.startDate.split('T')[0])))],
        ['Inseminação Planejada', formatDate(cycle.inseminationDate)],
        ['Previsão de Parto', formatDate(cycle.dueDate)]
      ];

      autoTable(doc, {
        startY: nextY + 5,
        head: [['Etapa de Manejo', 'Data / Detalhe']],
        body: summaryData,
        theme: 'striped',
        headStyles: { fillColor: [10, 37, 88], fontStyle: 'bold' },
        styles: { fontSize: 10 },
        margin: { left: margin, right: margin }
      });

      // --- RELAÇÃO DE ANIMAIS ---
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const sowsY = (doc as any).lastAutoTable.finalY + 12;
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text(`3. Controle de Plantel (${cycle.sows.length} porcas)`, margin, sowsY);

      const sowsTableData = cycle.sows.map((s, index) => [
        index + 1,
        s.id,
        s.breed,
        s.category,
        s.boarBreed || '-'
      ]);

      autoTable(doc, {
        startY: sowsY + 5,
        head: [['#', 'Brinco/ID', 'Raça Porca', 'Categoria', 'Genética Macho']],
        body: sowsTableData,
        theme: 'grid',
        headStyles: { fillColor: [10, 37, 88], fontStyle: 'bold' },
        styles: { fontSize: 9 },
        margin: { left: margin, right: margin }
      });

      // --- RASTREABILIDADE DO SÉMEN ---
      if (cycle.semenTraceability) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const semenY = (doc as any).lastAutoTable.finalY + 12;
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text('4. Rastreabilidade do Sémen', margin, semenY);

        const semenData = [
          ['Empresa Fornecedora:', cycle.semenTraceability.companyName || '-'],
          ['ID do Varrasco:', cycle.semenTraceability.boarId || '-'],
          ['Lote do Sémen:', cycle.semenTraceability.batch || '-'],
          ['Data de Recolha:', cycle.semenTraceability.collectionDate ? formatDate(cycle.semenTraceability.collectionDate) : '-'],
          ['Data de Utilidade:', cycle.semenTraceability.utilityDate ? formatDate(cycle.semenTraceability.utilityDate) : '-']
        ];

        autoTable(doc, {
          startY: semenY + 5,
          margin: { left: margin },
          body: semenData,
          theme: 'plain',
          styles: { fontSize: 10, cellPadding: 1 },
          columnStyles: { 0: { fontStyle: 'bold', cellWidth: 50 } }
        });
      }

      // --- OBSERVAÇÕES ---
      if (cycle.observations) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const obsY = (doc as any).lastAutoTable.finalY + 12;
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text(`${cycle.semenTraceability ? '5' : '4'}. Observações de Manejo`, margin, obsY);

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        const splitText = doc.splitTextToSize(cycle.observations, pageWidth - (margin * 2));
        doc.text(splitText, margin, obsY + 8);
      }

      // --- RODAPÉ COM DADOS DA EMPRESA ---
      const totalPages = doc.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);

        // Rodapé com linha
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.3);
        doc.line(margin, doc.internal.pageSize.getHeight() - 20, pageWidth - margin, doc.internal.pageSize.getHeight() - 20);

        doc.setFontSize(7);
        doc.setTextColor(100, 116, 139);

        const footerY = doc.internal.pageSize.getHeight() - 15;
        doc.setFont('helvetica', 'bold');
        doc.text('PROGENE - Melhoramento Genético Animal | NIF: 293895392', pageWidth / 2, footerY, { align: 'center' });

        doc.setFont('helvetica', 'normal');
        doc.text('Fazenda, prédio farmácia 1º andar | 3564551 / 5826085 | progenecomercial@gmail.com', pageWidth / 2, footerY + 4, { align: 'center' });

        doc.setFontSize(6);
        doc.text(`Página ${i} de ${totalPages} | Gerado em ${formatDate(new Date())}`, pageWidth / 2, footerY + 8, { align: 'center' });
      }

      const fileName = sanitizeFilename(`Progene_Relatorio_Ciclo_${cycle.id.slice(-4)}`);
      doc.save(`${fileName}.pdf`);
    } catch (error) {
      console.error('Falha ao gerar PDF:', error);
      alert('Erro ao gerar o relatório Progene.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <button
      onClick={generatePDF}
      disabled={isGenerating}
      className={`p-2 rounded-xl transition-all flex items-center gap-2 shadow-sm ${isGenerating
        ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
        : 'bg-blue-50 text-blue-700 hover:bg-[#0a2558] hover:text-white border border-blue-100'
        }`}
      title="Gerar Relatório Progene"
    >
      {isGenerating ? (
        <>
          <Loader2 className="animate-spin" size={18} />
          <span className="text-xs font-bold uppercase tracking-wider">Gerando...</span>
        </>
      ) : (
        <>
          <FileText size={18} />
          <span className="text-xs font-bold uppercase tracking-wider">Relatório</span>
        </>
      )}
    </button>
  );
};

export default ReportGenerator;
