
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
