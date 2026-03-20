
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AppState } from '../types';
import { formatDate } from '../utils/dateHelpers';

export const generateReproductiveReport = (state: AppState) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;

  // --- CABEÇALHO ---
  doc.setFillColor(10, 37, 88);
  doc.rect(0, 0, pageWidth, 45, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(24);
  doc.setFont('helvetica', 'bold');
  doc.text('PROGENE', margin, 22);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('MELHORAMENTO GENÉTICO ANIMAL', margin, 28);

  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('RELATÓRIO ZOOTÉCNICO GLOBAL', pageWidth - margin, 20, { align: 'right' });

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(200, 200, 200);
  doc.text(`PROPRIEDADE: ${state.property.ownerName.toUpperCase()}`, pageWidth - margin, 26, { align: 'right' });
  doc.text(`DATA: ${new Date().toLocaleDateString('pt-BR')}`, pageWidth - margin, 31, { align: 'right' });

  // Summary Stats
  let totalBorn = 0;
  let bornAlive = 0;
  let totalSowsInseminated = 0;
  let totalFarrowings = 0;

  state.cycles.forEach(c => {
    totalSowsInseminated += c.sows.length;
    c.sows.forEach(s => {
      if (s.farrowing?.outcome === 'Nascimento') {
        totalFarrowings++;
        totalBorn += s.farrowing.totalBorn || 0;
        bornAlive += s.farrowing.bornAlive || 0;
      }
    });
  });

  autoTable(doc, {
    startY: 55,
    head: [['Resumo de Performance Global', 'Valor']],
    body: [
      ['Total de Matrizes Inseminadas', totalSowsInseminated.toString() + ' matrizes'],
      ['Total de Partos Registrados', totalFarrowings.toString() + ' partos'],
      ['Taxa de Natalidade Global', totalSowsInseminated > 0 ? `${((totalFarrowings / totalSowsInseminated) * 100).toFixed(1)}%` : '0%'],
      ['Efetivo de Nascidos Vivos', bornAlive.toString() + ' leitões'],
      ['Taxa de Sobrevivência (Vivos/Total)', totalBorn > 0 ? `${((bornAlive / totalBorn) * 100).toFixed(1)}%` : '0%'],
    ],
    theme: 'striped',
    headStyles: { fillColor: [10, 37, 88], fontStyle: 'bold' },
    styles: { fontSize: 10, cellPadding: 5 }
  });

  // Detailed Cycles Table
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('DESEMPENHO POR CICLO REPRODUTIVO', 14, (doc as any).lastAutoTable.finalY + 15);

  const cycleData = state.cycles.map(c => [
    formatDate(c.startDate),
    c.hormoneType,
    c.sows.length.toString(),
    c.sows.filter(s => s.farrowing?.outcome === 'Nascimento').length.toString(),
    c.sows.reduce((acc, s) => acc + (s.farrowing?.totalBorn || 0), 0).toString()
  ]);

  autoTable(doc, {
    startY: (doc as any).lastAutoTable.finalY + 20,
    head: [['Início Sincro', 'Protocolo', 'Matrizes', 'Partos', 'Nascidos']],
    body: cycleData,
    theme: 'grid',
    headStyles: { fillColor: [51, 65, 85], fontStyle: 'bold' },
    styles: { fontSize: 9 }
  });

  // Piglet Details
  doc.addPage();
  // Header on new page
  doc.setFillColor(10, 37, 88);
  doc.rect(0, 0, pageWidth, 25, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text('RASTREABILIDADE COMPLETA DE LEITÕES', 14, 16);

  const pigletData: (string | number)[][] = [];
  state.cycles.forEach(c => {
    c.sows.forEach(s => {
      if (s.farrowing?.piglets) {
        s.farrowing.piglets.forEach(p => {
          pigletData.push([
            p.pigletId,
            p.earTag || '---',
            s.id,
            s.boarBreed,
            p.condition,
            `${p.birthWeight}kg`,
            p.destination || '---'
          ]);
        });
      }
    });
  });

  autoTable(doc, {
    startY: 35,
    head: [['ID Leitão', 'Brinco', 'Mãe (Matriz)', 'Pai (IA)', 'Condição', 'Peso', 'Destino']],
    body: pigletData,
    theme: 'striped',
    headStyles: { fillColor: [16, 185, 129], fontStyle: 'bold' },
    styles: { fontSize: 8 }
  });

  // Rodapé em todas as páginas
  const totalPaginas = doc.getNumberOfPages();
  for (let i = 1; i <= totalPaginas; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    const footerY = doc.internal.pageSize.getHeight() - 10;
    doc.text(`Progene App | Página ${i} de ${totalPaginas} | Emitido em ${new Date().toLocaleString('pt-BR')}`, pageWidth / 2, footerY, { align: 'center' });
  }

  doc.save(`Relatorio_Global_Progene_${new Date().getTime()}.pdf`);
};

export const generateSowReport = (sow: any) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;

  // --- CABEÇALHO ---
  doc.setFillColor(15, 23, 42); // Navy Dark
  doc.rect(0, 0, pageWidth, 50, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(26);
  doc.setFont('helvetica', 'bold');
  doc.text('FICHA TÉCNICA INDIVIDUAL', margin, 25);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('REPRODUTORA SUÍNA - CONTROLO PROGENE', margin, 32);

  doc.setFontSize(16);
  doc.text(`MATRIZ #${sow.id}`, pageWidth - margin, 25, { align: 'right' });
  doc.setFontSize(10);
  doc.text(`${sow.breed.toUpperCase()} | ${sow.category.toUpperCase()}`, pageWidth - margin, 32, { align: 'right' });

  // Informações Básicas
  autoTable(doc, {
    startY: 60,
    head: [['Identificação Ativa', 'Dados Técnicos']],
    body: [
      ['ID do Brinco', sow.id],
      ['Raça Dominante', sow.breed],
      ['Categoria Atual', sow.category],
      ['Ordem de Parto (Parity)', sow.parity?.toString() || '0'],
      ['Status Bio-Reprodutivo', sow.status || 'Não Informado'],
      ['Último Desmame', sow.lastWeaningDate ? formatDate(sow.lastWeaningDate) : 'N/A'],
    ],
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42] },
    styles: { fontSize: 10 }
  });

  // Performance Acumulada
  const history = sow.history || [];
  const totalBorn = history.reduce((acc: number, f: any) => acc + (f.totalBorn || 0), 0);
  const totalAlive = history.reduce((acc: number, f: any) => acc + (f.bornAlive || 0), 0);
  const totalWeaned = history.reduce((acc: number, f: any) => acc + (f.weanedCount || 0), 0);

  autoTable(doc, {
    startY: (doc as any).lastAutoTable.finalY + 15,
    head: [['Indicadores Vitalícios / Zootécnicos', 'Resultado Acumulado']],
    body: [
      ['Total de Ciclos Reprodutivos', history.length.toString()],
      ['Taxa de Natalidade Individual', history.length > 0 ? `${((history.filter((f: any) => f.outcome === 'Nascimento').length / history.length) * 100).toFixed(1)}%` : '0%'],
      ['Total de Leitões Nascidos (Histórico)', totalBorn.toString()],
      ['Média de Nascidos Vivos / Parto', history.length > 0 ? (totalAlive / history.length).toFixed(1) : '0'],
      ['Total de Leitões Desmamados', totalWeaned.toString()],
      ['Taxa de Eficiência de Desmame', totalAlive > 0 ? `${((totalWeaned / totalAlive) * 100).toFixed(1)}%` : '0%'],
    ],
    theme: 'grid',
    headStyles: { fillColor: [59, 130, 246] },
    styles: { fontSize: 10 }
  });

  // Histórico de Ciclos
  if (history.length > 0) {
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('HISTÓRICO DE CICLOS E LEITEGADAS', 14, (doc as any).lastAutoTable.finalY + 15);

    const historyData = history.map((f: any, idx: number) => [
      `#${history.length - idx}`,
      formatDate(f.actualDate),
      f.outcome,
      f.totalBorn || 0,
      f.bornAlive || 0,
      f.weanedCount || 0,
      f.avgWeight ? `${f.avgWeight}kg` : '---'
    ]);

    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 20,
      head: [['Ciclo', 'Data Evento', 'Resultado', 'Nasc.', 'Vivos', 'Desm.', 'Peso Méd.']],
      body: historyData,
      theme: 'striped',
      headStyles: { fillColor: [71, 85, 105] },
      styles: { fontSize: 9 }
    });
  }

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(100);
    doc.text(`Ficha Técnica Individual - Progene melhoremento Genético Animal`, margin, doc.internal.pageSize.getHeight() - 10);
    doc.text(`Página ${i} de ${pageCount}`, pageWidth - margin, doc.internal.pageSize.getHeight() - 10, { align: 'right' });
  }

  doc.save(`Ficha_Sow_${sow.id}_${new Date().getTime()}.pdf`);
};

export const generateServiceReceiptPDF = (receipt: any, producers: any[]) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;

  const producer = producers.find(p => p.id === receipt.producerId);

  // --- CABEÇALHO ---
  doc.setFillColor(30, 64, 175); // Blue-700
  doc.rect(0, 0, pageWidth, 50, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(28);
  doc.setFont('helvetica', 'bold');
  doc.text('RECIBO DE SERVIÇO', margin, 25);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Suporte & Assistência Técnica PROGENE', margin, 32);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('Equipamentos, Genética e Nutrição de Alta Performance', margin, 37);

  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`Nº ${receipt.id}`, pageWidth - margin, 25, { align: 'right' });
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`DATA: ${formatDate(receipt.date)}`, pageWidth - margin, 32, { align: 'right' });

  // Informações do Produtor e Consultoria
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('CLIENTE / PRODUTOR:', margin, 65);
  doc.text('PROGENE S.U. LDA:', pageWidth / 2 + 7, 65);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(receipt.producerName.toUpperCase(), margin, 72);
  doc.text(producer?.location || '---', margin, 77);
  doc.text(producer?.island || '---', margin, 82);

  doc.setFont('helvetica', 'bold');
  doc.text('MELHORAMENTO GENÉTICO ANIMAL', pageWidth / 2 + 7, 72);
  doc.setFont('helvetica', 'normal');
  doc.text('NIF: 293895392', pageWidth / 2 + 7, 77);
  doc.text('FAZENDA, PRÉDIO FARMÁCIA 1º ANDAR', pageWidth / 2 + 7, 82);
  doc.text('PRAIA, SANTIAGO - CABO VERDE', pageWidth / 2 + 7, 87);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 64, 175);
  doc.text('3564551 / 5826085 | progene.comercial@besafegroup.cv', pageWidth / 2 + 7, 92);

  // Tabela de Itens
  const tableData = receipt.items.map((item: any) => [
    item.description,
    item.quantity.toString(),
    `${item.price.toLocaleString()} ECV`,
    `${item.total.toLocaleString()} ECV`
  ]);

  if (receipt.transportCost > 0) {
    tableData.push([
      'Custo de Transporte / Deslocação',
      '1',
      `${receipt.transportCost.toLocaleString()} ECV`,
      `${receipt.transportCost.toLocaleString()} ECV`
    ]);
  }

  autoTable(doc, {
    startY: 100,
    head: [['DESCRIÇÃO DO SERVIÇO', 'QTD', 'PREÇO UNIT.', 'TOTAL']],
    body: tableData,
    theme: 'striped',
    headStyles: { fillColor: [30, 64, 175], fontStyle: 'bold' },
    styles: { fontSize: 10, cellPadding: 5 },
    columnStyles: {
      0: { cellWidth: 100 },
      1: { halign: 'center' },
      2: { halign: 'right' },
      3: { halign: 'right' }
    }
  });

  // Resumo de Totais
  const finalY = (doc as any).lastAutoTable.finalY + 10;
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('RESUMO DO PAGAMENTO', pageWidth - 80, finalY + 10);
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('SUBTOTAL:', pageWidth - 80, finalY + 20);
  doc.text(`${(receipt.totalAmount - receipt.transportCost).toLocaleString()} ECV`, pageWidth - margin, finalY + 20, { align: 'right' });

  if (receipt.transportCost > 0) {
    doc.text('TRANSPORTE:', pageWidth - 80, finalY + 25);
    doc.text(`${receipt.transportCost.toLocaleString()} ECV`, pageWidth - margin, finalY + 25, { align: 'right' });
  }

  doc.setLineWidth(0.5);
  doc.line(pageWidth - 80, finalY + 28, pageWidth - margin, finalY + 28);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(30, 64, 175);
  doc.text('TOTAL PAGO:', pageWidth - 80, finalY + 36);
  doc.text(`${receipt.totalAmount.toLocaleString()} ECV`, pageWidth - margin, finalY + 36, { align: 'right' });

  // Notas
  if (receipt.notes) {
    const notesY = finalY + 60;
    doc.setTextColor(100);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('OBSERVAÇÕES:', margin, notesY);
    doc.setFont('helvetica', 'italic');
    const splitNotes = doc.splitTextToSize(receipt.notes, pageWidth - (margin * 2));
    doc.text(splitNotes, margin, notesY + 5);
  }

  // Assinatura e Rodapé
  const footerY = doc.internal.pageSize.getHeight() - 30;
  doc.setDrawColor(200);
  doc.line(margin, footerY, 80, footerY);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(150);
  doc.text('ASSINATURA DO TÉCNICO', 14, footerY + 5);

  doc.text('OBRIGADO PELA PREFERÊNCIA', pageWidth / 2, doc.internal.pageSize.getHeight() - 10, { align: 'center' });
  doc.text('Documento processado por computador', pageWidth / 2, doc.internal.pageSize.getHeight() - 6, { align: 'center' });

  doc.save(`Recibo_Progene_${receipt.id}.pdf`);
};
