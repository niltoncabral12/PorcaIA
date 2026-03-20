
import React, { useState } from 'react';
import { ReproductiveCycle } from '../types';
import { formatDate } from '../utils/dateHelpers';
import { Printer, Loader2 } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { sanitizeFilename } from '../services/pdfService';

interface Props {
  cycle: ReproductiveCycle;
}

const ReceiptGenerator: React.FC<Props> = ({ cycle }) => {
  const [isGenerating, setIsGenerating] = useState(false);

  const generatePDF = async () => {
    if (!cycle.receipt) {
      alert('Por favor, preencha os dados do recibo antes de gerar o PDF.');
      return;
    }

    setIsGenerating(true);
    await new Promise(resolve => setTimeout(resolve, 600));

    try {
      const doc = new jsPDF();
      const margin = 20;
      const pageWidth = doc.internal.pageSize.getWidth();
      const r = cycle.receipt;

      // --- CABEÇALHO ---
      doc.setTextColor(10, 37, 88);
      doc.setFontSize(24);
      doc.setFont('helvetica', 'bold');
      doc.text('Progene', margin, 28);

      doc.setFontSize(7);
      doc.text('MELHORAMENTO GENÉTICO ANIMAL', margin, 33);

      doc.setFontSize(10);
      doc.text('PROGENE Sociedade Unipessoal, Lda', pageWidth - margin, 25, { align: 'right' });
      doc.setFontSize(8);
      doc.text('NIF: 293895392', pageWidth - margin, 30, { align: 'right' });
      doc.text('Fazenda, prédio farmácia 1º andar', pageWidth - margin, 34, { align: 'right' });

      // Linha separadora
      doc.setDrawColor(10, 37, 88);
      doc.setLineWidth(0.5);
      doc.line(margin, 40, pageWidth - margin, 40);

      // --- DADOS DO CLIENTE ---
      doc.setFontSize(10);
      doc.setTextColor(50, 50, 50);
      doc.setFont('helvetica', 'bold');
      doc.text(`Cliente: ${cycle.property.ownerName}`, margin, 50);
      doc.setFont('helvetica', 'normal');
      doc.text(`Propriedade: ${cycle.property.location}`, margin, 55);

      // --- TABELA DE RESUMO DO SERVIÇO ---
      doc.setFont('helvetica', 'bold');
      doc.text('DETALHAMENTO DOS CUSTOS', margin, 68);

      const semenRows = (r.semenItems && r.semenItems.length > 0)
        ? r.semenItems.map(item => [`Sémen: ${item.breed}`, item.quantity, item.unitPrice.toLocaleString() + ' CVE', (item.quantity * item.unitPrice).toLocaleString() + ' CVE'])
        : [[`Sémen (Utilização de 2 doses por fêmea)`, r.semen.quantity, r.semen.unitPrice.toLocaleString() + ' CVE', (r.semen.quantity * r.semen.unitPrice).toLocaleString() + ' CVE']];

      const items = [
        [`Hormônio (${cycle.hormoneType}) - Protocolo Sincro`, r.hormone.quantity, r.hormone.unitPrice.toLocaleString() + ' CVE', (r.hormone.quantity * r.hormone.unitPrice).toLocaleString() + ' CVE'],
        ...semenRows,
        [`Mão de obra técnica especializada`, '-', '-', r.labor.unitPrice.toLocaleString() + ' CVE'],
        [`Taxas de Transporte / Deslocação`, '-', '-', r.transport.unitPrice.toLocaleString() + ' CVE'],
      ];

      let totalSemen = 0;
      if (r.semenItems && r.semenItems.length > 0) {
        totalSemen = r.semenItems.reduce((acc, item) => acc + (item.quantity * item.unitPrice), 0);
      } else {
        totalSemen = r.semen.quantity * r.semen.unitPrice;
      }

      const total = (r.hormone.quantity * r.hormone.unitPrice) +
        totalSemen +
        r.transport.unitPrice +
        r.labor.unitPrice;

      autoTable(doc, {
        startY: 72,
        head: [['Discriminação do Item', 'Qtd Animais', 'Preço/Animal', 'Subtotal (CVE)']],
        body: [
          ...items,
          [{ content: 'VALOR TOTAL A PAGAR', colSpan: 3, styles: { halign: 'right', fontStyle: 'bold', fillColor: [240, 244, 255] } }, { content: total.toLocaleString() + ' CVE', styles: { fontStyle: 'bold', fillColor: [240, 244, 255] } }]
        ],
        theme: 'grid',
        headStyles: { fillColor: [10, 37, 88], textColor: [255, 255, 255], fontStyle: 'bold' },
        styles: { fontSize: 8.5, cellPadding: 4 },
        margin: { left: margin, right: margin }
      });

      const nextY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12;

      const boarBreedsLabel = (r.semenItems && r.semenItems.length > 0)
        ? r.semenItems.map(i => i.breed).join(', ')
        : (r.boarBreedObs || 'N/A');

      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text(`Genética do Sêmen Utilizada: ${boarBreedsLabel}`, margin, nextY);

      // --- OBSERVAÇÕES DO RECIBO ---
      let obsY = nextY + 15;
      if (r.observations) {
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(10, 37, 88);
        doc.text('OBSERVAÇÕES DO SERVIÇO', margin, obsY);

        doc.setFontSize(8.5);
        doc.setFont('helvetica', 'italic');
        doc.setTextColor(71, 85, 105);
        const splitObs = doc.splitTextToSize(r.observations, pageWidth - (margin * 2));
        doc.text(splitObs, margin, obsY + 6);
        obsY += (splitObs.length * 4) + 10;
      }

      // --- DATAS DE MANEJO ---
      const datesY = obsY + 5;
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(10, 37, 88);
      doc.text('CRONOGRAMA REPRODUTIVO DO CICLO', margin, datesY);

      autoTable(doc, {
        startY: datesY + 5,
        head: [['Etapa Técnica', 'Data Realizada / Prevista']],
        body: [
          ['Sincronização (Aplicação Hormonal)', formatDate(cycle.startDate)],
          ['Inseminação Artificial (Manejo IA)', formatDate(cycle.inseminationDate)],
          ['Previsão Estimada de Parto (Estimativa)', formatDate(cycle.dueDate)]
        ],
        theme: 'grid',
        headStyles: { fillColor: [241, 245, 249], textColor: [10, 37, 88], fontStyle: 'bold' },
        styles: { fontSize: 8.5 },
        margin: { left: margin, right: margin }
      });

      // --- CONTATOS NO RODAPÉ ---
      const footerY = doc.internal.pageSize.getHeight() - 45;
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(10, 37, 88);
      doc.text('Suporte & Assistência Técnica PROGENE:', margin, footerY);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text('Equipamentos, Genética e Nutrição de Alta Performance', margin, footerY + 5);
      doc.text('3564551 / 5826085 | progenecomercial@gmail.com', margin, footerY + 9);

      // --- ASSINATURAS ---
      const signY = footerY + 20;

      doc.setFontSize(8);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(148, 163, 184);
      doc.text(`Registro emitido eletronicamente via Progene App em: ${formatDate(new Date())}`, margin, signY);

      const lineLen = 70;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.5);

      const centerX = pageWidth / 2;
      doc.line(centerX - (lineLen / 2), signY + 15, centerX + (lineLen / 2), signY + 15);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(10, 37, 88);
      doc.text('ASSINATURA DO TÉCNICO RESPONSÁVEL', centerX, signY + 20, { align: 'center' });

      const fileName = sanitizeFilename(`Progene_Recibo_${cycle.id.slice(-4)}`);
      doc.save(`${fileName}.pdf`);
    } catch (error) {
      console.error(error);
      alert('Erro ao gerar o PDF do recibo Progene.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <button
      onClick={generatePDF}
      disabled={isGenerating}
      className={`px-6 py-3 rounded-2xl transition-all flex items-center gap-2 shadow-sm font-bold text-sm ${isGenerating
        ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
        : 'bg-emerald-600 text-white hover:bg-emerald-700 active:scale-95'
        }`}
    >
      {isGenerating ? <Loader2 className="animate-spin" size={18} /> : <Printer size={18} />}
      IMPRIMIR RECIBO (PDF)
    </button>
  );
};

export default ReceiptGenerator;
