
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AppState } from '../types';
import { formatDate } from '../utils/dateHelpers';
import { addDays } from 'date-fns';

export const sanitizeFilename = (name: string): string => {
  return name
    .normalize('NFD') // Decompõe acentos
    .replace(/[\u0300-\u036f]/g, '') // Remove acentos
    .replace(/[^a-zA-Z0-9_\-]/g, '_') // Substitui caracteres especiais por _
    .replace(/_{2,}/g, '_') // Remove múltiplos _
    .replace(/^_+|_+$/g, '') // Remove _ no início ou fim
    .toLowerCase();
};

export const generateReproductiveReport = (state: AppState) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;

  // --- CORES DA MARCA ---
  const PRIMARY: [number, number, number] = [10, 37, 88];   // Navy Progene
  const SECONDARY: [number, number, number] = [59, 130, 246]; // Blue
  const ACCENT: [number, number, number] = [16, 185, 129];    // Success
  const TEXT: [number, number, number] = [30, 41, 59];        // Slate-800

  // --- PÁGINA 1: DASHBOARD GLOBAL ---
  // Header
  doc.setFillColor(...PRIMARY);
  doc.rect(0, 0, pageWidth, 55, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(32);
  doc.setFont('helvetica', 'bold');
  doc.text('PROGENE', margin, 30);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('MELHORAMENTO GENÉTICO ANIMAL', margin, 37);

  doc.setFontSize(8);
  doc.text('NIF: 293895392 | 3564551 / 5826085', margin, 42);
  doc.text('Fazenda, prédio farmácia 1º andar | Praia, Santiago - CV', margin, 46);
  doc.text('progene.comercial@besafegroup.cv', margin, 50);

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('RELATÓRIO ZOOTÉCNICO GLOBAL', pageWidth - margin, 25, { align: 'right' });

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(200, 200, 200);
  doc.text(`RESPONSÁVEL: ${state.property.ownerName.toUpperCase()}`, pageWidth - margin, 32, { align: 'right' });
  doc.text(`DATA DE EMISSÃO: ${new Date().toLocaleDateString('pt-BR')}`, pageWidth - margin, 38, { align: 'right' });

  // Summary Stats Boxes
  let totalBorn = 0;
  let bornAlive = 0;
  let totalSowsInseminated = 0;
  let totalFarrowings = 0;
  let totalWeaned = 0;

  state.cycles.forEach(c => {
    totalSowsInseminated += c.sows.length;
    c.sows.forEach(s => {
      if (s.farrowing?.outcome === 'Nascimento') {
        totalFarrowings++;
        totalBorn += s.farrowing.totalBorn || 0;
        bornAlive += s.farrowing.bornAlive || 0;
        totalWeaned += s.farrowing.weanedCount || 0;
      }
    });
  });

  const birthRate = totalSowsInseminated > 0 ? (totalFarrowings / totalSowsInseminated) * 100 : 0;
  const survivalRate = totalBorn > 0 ? (bornAlive / totalBorn) * 100 : 0;

  // Resumo em Tabela Estilizada
  doc.setTextColor(...TEXT);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('1. Indicadores de Performance da Unidade', margin, 75);

  autoTable(doc, {
    startY: 82,
    head: [['Indicador Chave', 'Valor Atual', 'Meta Progene', 'Status']],
    body: [
      ['Taxa de Natalidade Global', `${birthRate.toFixed(1)}%`, '92.0%', birthRate >= 92 ? 'EXCELENTE' : 'EM ALERTA'],
      ['Média de Nascidos Vivos/Parto', totalFarrowings > 0 ? (bornAlive / totalFarrowings).toFixed(1) : '0.0', '13.5', 'ANÁLISE'],
      ['Taxa de Sobrevivência Pré-Desmame', `${survivalRate.toFixed(1)}%`, '94.0%', survivalRate >= 94 ? 'BOM' : 'CRÍTICO'],
      ['Total de Leitões Produzidos', bornAlive.toString() + ' leitões', '---', 'ATIVO'],
    ],
    theme: 'grid',
    headStyles: { fillColor: PRIMARY, fontStyle: 'bold' },
    styles: { fontSize: 10, cellPadding: 6 },
    columnStyles: {
      3: { fontStyle: 'bold' }
    }
  });

  // Detailed Cycles
  const nextY = (doc as any).lastAutoTable.finalY + 15;
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('2. Desempenho por Ciclo Reprodutivo', margin, nextY);

  const cycleData = state.cycles.map(c => [
    formatDate(c.startDate),
    c.hormoneType,
    c.sows.length.toString(),
    c.sows.filter(s => s.farrowing?.outcome === 'Nascimento').length.toString(),
    c.sows.reduce((acc, s) => acc + (s.farrowing?.totalBorn || 0), 0).toString(),
    c.sows.reduce((acc, s) => acc + (s.farrowing?.bornAlive || 0), 0).toString()
  ]);

  autoTable(doc, {
    startY: nextY + 7,
    head: [['Início Ciclo', 'Protocolo', 'Matrizes', 'Partos', 'Total Nasc.', 'Vivos']],
    body: cycleData,
    theme: 'striped',
    headStyles: { fillColor: SECONDARY, fontStyle: 'bold' },
    styles: { fontSize: 9, cellPadding: 4 }
  });

  // --- PÁGINA 2: RASTREABILIDADE DE LEITÕES ---
  doc.addPage();
  doc.setFillColor(...PRIMARY);
  doc.rect(0, 0, pageWidth, 25, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('3. Rastreabilidade Detalhada de Leitões', margin, 16);

  const pigletData: (string | number)[][] = [];
  state.cycles.forEach(c => {
    c.sows.forEach(s => {
      if (s.farrowing?.piglets) {
        s.farrowing.piglets.forEach(p => {
          pigletData.push([
            p.pigletId,
            p.earTag || '---',
            s.id,
            s.boarBreed || '---',
            p.condition,
            `${p.birthWeight}kg`,
            p.destination || 'Em Engorda'
          ]);
        });
      }
    });
  });

  autoTable(doc, {
    startY: 35,
    head: [['ID Leitão', 'Brinco', 'Matriz Mãe', 'Genética Pai', 'Condição', 'Peso Nasc.', 'Status Atual']],
    body: pigletData,
    theme: 'grid',
    headStyles: { fillColor: ACCENT, fontStyle: 'bold' },
    styles: { fontSize: 8, cellPadding: 3 }
  });

  // Footer & Page Numbers
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(margin, doc.internal.pageSize.getHeight() - 20, pageWidth - margin, doc.internal.pageSize.getHeight() - 20);

    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    const footerText = `PROGENE - MELHORAMENTO GENÉTICO ANIMAL | RELATÓRIO ZOOTÉCNICO GLOBAL | PÁGINA ${i} DE ${totalPages}`;
    doc.text(footerText, pageWidth / 2, doc.internal.pageSize.getHeight() - 12, { align: 'center' });
  }

  const fileName = sanitizeFilename(`PROGENE_Relatorio_Global_${state.property.ownerName}_${new Date().getTime()}`);
  doc.save(`${fileName}.pdf`);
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

  doc.setFontSize(7);
  doc.text('NIF: 293895392 | Contato: 3564551 / 5826085', margin, 37);
  doc.text('progene.comercial@besafegroup.cv | Praia, Santiago - CV', margin, 41);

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

  const fileName = sanitizeFilename(`Ficha_Sow_${sow.id}_${new Date().getTime()}`);
  doc.save(`${fileName}.pdf`);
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
    `${item.price.toLocaleString()} CVE`,
    `${item.total.toLocaleString()} CVE`
  ]);

  if (receipt.transportCost > 0) {
    tableData.push([
      'Custo de Transporte / Deslocação',
      '1',
      `${receipt.transportCost.toLocaleString()} CVE`,
      `${receipt.transportCost.toLocaleString()} CVE`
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
  doc.text('RESUMO DO PAGAMENTO', pageWidth - 100, finalY + 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('SUBTOTAL:', pageWidth - 100, finalY + 20);
  doc.text(`${(receipt.totalAmount - receipt.transportCost).toLocaleString()} CVE`, pageWidth - margin, finalY + 20, { align: 'right' });

  if (receipt.transportCost > 0) {
    doc.text('TRANSPORTE:', pageWidth - 100, finalY + 25);
    doc.text(`${receipt.transportCost.toLocaleString()} CVE`, pageWidth - margin, finalY + 25, { align: 'right' });
  }

  doc.setLineWidth(0.5);
  doc.line(pageWidth - 100, finalY + 28, pageWidth - margin, finalY + 28);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(30, 64, 175);
  doc.text('TOTAL A PAGAR:', pageWidth - 100, finalY + 36);
  doc.text(`${receipt.totalAmount.toLocaleString()} CVE`, pageWidth - margin, finalY + 36, { align: 'right' });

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

  const fileName = sanitizeFilename(`Recibo_Progene_${receipt.id}`);
  doc.save(`${fileName}.pdf`);
};

export const generateTechnicalBatchReport = (sows: any[], producer: any, state: AppState) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  const navy: [number, number, number] = [15, 23, 42];
  const blue: [number, number, number] = [37, 99, 235];
  const emerald: [number, number, number] = [16, 185, 129];
  const slate: [number, number, number] = [100, 116, 139];

  // Helper for Section Headers
  const sectionHeader = (text: string, y: number) => {
    doc.setFillColor(248, 250, 252);
    doc.rect(margin, y, pageWidth - (margin * 2), 10, 'F');
    doc.setTextColor(navy[0], navy[1], navy[2]);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(text.toUpperCase(), margin + 2, y + 7);
  };

  // --- CAPA / CABEÇALHO ---
  doc.setFillColor(navy[0], navy[1], navy[2]);
  doc.rect(0, 0, pageWidth, 55, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(28);
  doc.setFont('helvetica', 'bold');
  doc.text('PROGENE', margin, 22);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('TECNOLOGIA E MELHORAMENTO GENÉTICO ANIMAL', margin, 31);

  doc.setFontSize(8);
  doc.text('NIF: 293895392 | Contatos: 3564551 / 5826085', margin, 36);
  doc.text('Fazenda, prédio farmácia 1º andar | Praia, Santiago - CV', margin, 40);
  doc.text('progene.comercial@besafegroup.cv', margin, 44);

  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('RELATÓRIO TÉCNICO DE PLANTEL', pageWidth - margin, 22, { align: 'right' });

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(producer.name.toUpperCase(), pageWidth - margin, 32, { align: 'right' });
  doc.text(`${producer.location} - ${producer.island || 'CABO VERDE'}`, pageWidth - margin, 37, { align: 'right' });
  doc.text(`EMISSÃO: ${new Date().toLocaleDateString('pt-BR')}`, pageWidth - margin, 42, { align: 'right' });

  // --- RESUMO DO LOTE ---
  sectionHeader('Resumo Executivo do Lote', 65);

  const totalSows = sows.length;
  const currentTotalAlive = sows.reduce((acc, s) => acc + (s.farrowing?.bornAlive || 0), 0);
  const avgParity = sows.length > 0 ? (sows.reduce((acc, s) => acc + (s.parity || 0), 0) / totalSows).toFixed(1) : '0';

  // Cálculo de médias baseadas em histórico
  let historicBornTotal = 0;
  let historicPartosTotal = 0;
  sows.forEach(s => {
    if (s.history) {
      historicPartosTotal += s.history.length;
      historicBornTotal += s.history.reduce((a: number, h: any) => a + (h.bornAlive || 0), 0);
    }
  });
  const historicAvg = historicPartosTotal > 0 ? (historicBornTotal / historicPartosTotal).toFixed(1) : '0';

  autoTable(doc, {
    startY: 78,
    head: [['Indicador de Performance', 'Valor Atual', 'Referência Progene']],
    body: [
      ['Volume de Matrizes no Lote', totalSows.toString() + ' matrizes', 'Base: Lote Selecionado'],
      ['Total de Leitões Vivos (Atuais)', currentTotalAlive.toString() + ' leitões', 'Traceabilidade Ativa'],
      ['Média Ordem Parto (Parity)', avgParity + 'º Parto', 'Ideal: 2.5 - 4.5'],
      ['Média Histórica Nascidos Vivos', historicAvg + ' leitões/parto', 'Ideal: > 12.0'],
      ['Sistema de Exploração', producer.productionSystem, 'Tipo de Manejo'],
    ],
    theme: 'striped',
    headStyles: { fillColor: navy, fontStyle: 'bold' },
    styles: { fontSize: 9, cellPadding: 4 }
  });

  // --- DETALHAMENTO INDIVIDUAL (Uma por página) ---
  sows.forEach((sow) => {
    doc.addPage();

    // Header Individual com Status
    doc.setFillColor(navy[0], navy[1], navy[2]);
    doc.rect(0, 0, pageWidth, 35, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text(`DOSSIÊ TÉCNICO: MATRIZ #${sow.id}`, margin, 22);

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    const statusText = (sow.status || 'N/A').toUpperCase();
    doc.text(`${sow.breed.toUpperCase()} | ${sow.category.toUpperCase()} | STATUS: ${statusText}`, margin, 29);

    // Encontra o ciclo para pegar a data prevista planejada da Agenda
    const associatedCycle = state.cycles.find(c =>
      c.id === sow.farrowing?.cycleId ||
      (c.sows.some(s => s.id === sow.id) && c.status === 'active')
    );
    const plannedDateStr = associatedCycle?.dueDate ? formatDate(associatedCycle.dueDate) : (sow.farrowing?.actualDate ? formatDate(sow.farrowing.actualDate) : '---');

    // Calcula previsão de desmame (+30 dias) a partir da data planejada (Agenda)
    let nextEventText = 'Aguardando Manejo';
    const referenceDate = associatedCycle?.dueDate || sow.farrowing?.actualDate;
    if (referenceDate) {
      const fDate = new Date(referenceDate);
      const calculatedWeaning = addDays(fDate, 30);
      nextEventText = `Desmame em ${formatDate(calculatedWeaning.toISOString().split('T')[0])}`;
    }

    // Grid de Informações Básicas
    autoTable(doc, {
      startY: 45,
      head: [['Característica Animal', 'Dados Registados em Sistema']],
      body: [
        ['Identificação (Brinco)', sow.id],
        ['Raça / Genética (Matriz)', sow.breed],
        ['Genética do Reprodutor (Pai)', sow.boarBreed || 'Não Informado'],
        ['Ordem de Parto Atual', `${sow.parity}º Parto`],
        ['Total Leitões Vivos (Ciclo Atual)', sow.farrowing?.bornAlive?.toString() || '0'],
        ['Data do Último Parto (Agenda)', plannedDateStr],
        ['Previsão Próximo Evento (Agenda + 30d)', nextEventText],
      ],
      theme: 'grid',
      headStyles: { fillColor: navy, fontStyle: 'bold' },
      styles: { fontSize: 9, cellPadding: 3 }
    });

    // Tabela de Leitões
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(navy[0], navy[1], navy[2]);
    doc.text('RASTREABILIDADE DA LEITEGADA ATIVA', margin, (doc as any).lastAutoTable.finalY + 12);

    if (sow.farrowing?.piglets && sow.farrowing.piglets.length > 0) {
      const pigletRows = sow.farrowing.piglets.map((p: any) => [
        p.pigletId,
        p.sex || '---',
        p.condition || 'VIVO',
        p.birthWeight ? `${p.birthWeight}kg` : '---',
        p.earTag || 'SEM BRINCO'
      ]);

      autoTable(doc, {
        startY: (doc as any).lastAutoTable.finalY + 18,
        head: [['Seq.', 'Sexo', 'Condição', 'Peso Nasc.', 'ID Brinco']],
        body: pigletRows,
        theme: 'striped',
        headStyles: { fillColor: emerald, fontSize: 8 },
        styles: { fontSize: 8, cellPadding: 2 }
      });
    } else {
      doc.setFontSize(9);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(slate[0], slate[1], slate[2]);
      doc.text('Nenhum dado de leitão individual capturado para este ciclo.', margin, (doc as any).lastAutoTable.finalY + 18);
    }

    // Histórico de Performance
    if (sow.history && sow.history.length > 0) {
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(navy[0], navy[1], navy[2]);
      const histY = (doc as any).lastAutoTable ? (doc as any).lastAutoTable.finalY + 12 : 150;
      doc.text('EVOLUÇÃO DOS ÚLTIMOS PARTOS', margin, histY);

      const historyRows = sow.history.slice(0, 4).map((h: any, i: number) => [
        `Parto ${sow.history.length - i}`,
        formatDate(h.actualDate),
        h.bornAlive || 0,
        h.stillborn || 0,
        h.weanedCount || 0,
        h.avgWeight ? `${h.avgWeight}kg` : '---'
      ]);

      autoTable(doc, {
        startY: histY + 6,
        head: [['Nº Parto', 'Data Parto', 'Vivos', 'Nati.', 'Desmam.', 'Peso Méd.']],
        body: historyRows,
        theme: 'grid',
        headStyles: { fillColor: slate, fontSize: 8 },
        styles: { fontSize: 8, cellPadding: 2 }
      });
    }
  });

  // --- FOOTER GLOBAL ---
  const totalPaginas = doc.getNumberOfPages();
  for (let i = 1; i <= totalPaginas; i++) {
    doc.setPage(i);
    doc.setLineWidth(0.5);
    doc.setDrawColor(navy[0], navy[1], navy[2]);
    doc.line(margin, pageHeight - 15, pageWidth - margin, pageHeight - 15);

    doc.setFontSize(7);
    doc.setTextColor(slate[0], slate[1], slate[2]);
    doc.setFont('helvetica', 'normal');
    doc.text('PROGENE - CONSULTORIA ZOOTÉCNICA DE ALTO DESEMPENHO', margin, pageHeight - 10);
    doc.text(`Página ${i} de ${totalPaginas}`, pageWidth - margin, pageHeight - 10, { align: 'right' });
  }

  const fileName = sanitizeFilename(`Relatorio_Progene_Plantel_${producer.name}`);
  doc.save(`${fileName}.pdf`);
};
