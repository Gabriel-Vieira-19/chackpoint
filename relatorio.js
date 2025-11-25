import { ApiService } from './apiService.js';
document.addEventListener('DOMContentLoaded', () => {

    const enterpriseId = localStorage.getItem('enterpriseId');
    const userId = localStorage.getItem('userId');
    const userGroup = localStorage.getItem('userGroup');

    if (!userGroup || !userId) {
        alert('Usuário não autenticado. Por favor, faça login novamente.');
        window.location.href = '/login';
        return;
    }

    setDefaultDates();
    const form = document.getElementById('report-filter-form');
    if (form) {
        form.addEventListener('submit', handleGenerateReport);
    }


    /**
     * Define datas iniciais (Início do mês até hoje)
     */
    function setDefaultDates() {
        const date = new Date();
        const firstDay = new Date(date.getFullYear(), date.getMonth(), 1);
        const today = new Date();

        const startInput = document.getElementById('start-date');
        const endInput = document.getElementById('end-date');

        if (startInput && endInput) {
            startInput.value = firstDay.toISOString().split('T')[0];
            endInput.value = today.toISOString().split('T')[0];
        }
    }

    /**
     * Controlador principal de geração de relatório
     */
    async function handleGenerateReport(event) {
        event.preventDefault();

        const startDate = document.getElementById('start-date').value;
        const endDate = document.getElementById('end-date').value;
        const reportType = document.getElementById('report-type').value;
        const btn = document.getElementById('btn-generate');

        // Estado de Loading (UX)
        const originalBtnText = btn.innerHTML;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Processando...';
        btn.disabled = true;

        try {
            // --- TROCAR PELA API REAL ---
            // const data = await fetch(`/api/reports?start=${startDate}&end=${endDate}`);
            // const result = await data.json();

            const apiService = new ApiService('https://megaware.incubadora.shop/incubadora/financial');
            const resultSummary = await apiService.generic('getFinancialSummary', {
                enterpriseId: enterpriseId,
                startDate,
                endDate
            });

            // --- FIM DA TROCA ---
            // const data = await mockApiCall(startDate, endDate); // Mock para teste

            const resultCashFlow = await apiService.generic('getCashFlow', {
                enterpriseId: enterpriseId,
                startDate,
                endDate
            });

            // 1. Atualiza Cards de KPI (Sempre visíveis se houver dados)
            updateKPIs(resultSummary.data);
            document.getElementById('kpi-section').classList.remove('hidden');

            // 2. Gerenciamento de Visibilidade das Seções
            const cashflowContainer = document.getElementById('cashflow-container');
            const defaultsContainer = document.getElementById('defaults-container');

            // Esconde tudo primeiro
            cashflowContainer.classList.add('hidden');
            defaultsContainer.classList.add('hidden');

            // Lógica de Exibição baseada no select
            const showCashflow = reportType === 'all' || reportType === 'cashflow';
            //const showDre = reportType === 'all' || reportType === 'dre';

            if (showCashflow) {
                const periodoData = document.getElementById('periodo-data');
                periodoData.textContent = `Período: ${formatDate(startDate)} a ${formatDate(endDate)}`;
                renderCashflow(resultCashFlow.data, resultSummary.data);
                cashflowContainer.classList.remove('hidden');

                const responseNonPayments = await apiService.generic('getNonPayment', { 'enterpriseId': enterpriseId });
                if (responseNonPayments.data) {
                    renderDefaults(responseNonPayments.data);
                    defaultsContainer.classList.remove('hidden');
                }
            }

        } catch (error) {
            console.error('Erro no relatório:', error);
            alert('Não foi possível gerar o relatório. Tente novamente.');
        } finally {
            btn.innerHTML = originalBtnText;
            btn.disabled = false;
        }
    }

    // --- RENDERIZADORES ---

    function updateKPIs(data) {
        setText('kpi-revenue', data.total_receita);
        setText('kpi-expense', data.total_despesa);

        const balanceEl = document.getElementById('kpi-balance');
        balanceEl.textContent = formatCurrency(data.saldo_atual);
        balanceEl.className = `text-xl font-bold mt-1 ${data.saldo_atual >= 0 ? 'text-blue-600' : 'text-red-600'}`;

        // Ticket Médio
        setText('kpi-ticket', data.ticket_medio.total, 'text-purple-600');
        document.getElementById('kpi-sales-count').textContent = `${data.ticket_medio.qtd} vendas/lançamentos`;
    }

    function calcularDiasAtraso(dataString) {
        const dataVencimento = new Date(dataString);
        const hoje = new Date();
        dataVencimento.setHours(0, 0, 0, 0);
        hoje.setHours(0, 0, 0, 0);
        const diferencaMs = hoje - dataVencimento;
        const dias = diferencaMs / (1000 * 60 * 60 * 24);
        return Math.max(0, dias);
    }


    function renderDefaults(items) {
        const tbody = document.getElementById('defaults-tbody');
        tbody.innerHTML = '';

        items.forEach(item => {
            const row = document.createElement('tr');
            row.className = 'border-b border-gray-100 hover:bg-red-50 transition-colors group';
            // Ajuste: Adicionado data-label em cada td
            row.innerHTML = `
            <td data-label="Descrição" class="p-3 font-medium text-gray-700 group-hover:text-red-800">
                ${item.Description} - ${item.Category.Description}
            </td>
            <td data-label="Vencimento" class="p-3 text-gray-600">${formatDate(item.DueDate)}</td>
            <td data-label="Dias Atraso" class="p-3 text-red-600 font-bold">${calcularDiasAtraso(item.DueDate)} dias</td>
            <td data-label="Valor" class="p-3 text-right font-bold text-gray-700">${formatCurrency(item.Amount)}</td>
        `;
            tbody.appendChild(row);
        });
    }

    function renderCashflow(items, summary) {
        const tbody = document.getElementById('cashflow-tbody');
        tbody.innerHTML = '';

        items.forEach(item => {
            const row = document.createElement('tr');
            row.className = 'border-b border-gray-100 hover:bg-gray-50';
            // Ajuste: Adicionado data-label em cada td
            row.innerHTML = `
            <td data-label="Categoria" class="p-3 text-gray-700">${item.Description}</td>
            <td data-label="Entradas" class="p-3 text-right text-green-600">${formatCurrency(item.Entradas)}</td>
            <td data-label="Saídas" class="p-3 text-right text-red-600">${formatCurrency(item.Saidas)}</td>
            <td data-label="Saldo" class="p-3 text-right font-semibold ${item.Saldo >= 0 ? 'text-blue-600' : 'text-red-600'}">
                ${formatCurrency(item.Saldo)}
            </td>
        `;
            tbody.appendChild(row);
        });

        // Atualiza rodapé da tabela (Mantido original)
        document.getElementById('total-in').textContent = formatCurrency(summary.total_receita);
        document.getElementById('total-out').textContent = formatCurrency(summary.total_despesa);
        const diffEl = document.getElementById('total-diff');
        diffEl.textContent = formatCurrency(summary.saldo_atual);
        diffEl.className = `p-3 text-right font-bold ${summary.saldo_atual >= 0 ? 'text-blue-700' : 'text-red-700'}`;
    }

    // --- UTILITÁRIOS ---

    function formatCurrency(value) {
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
    }

    function formatDate(dateString) {
        if (!dateString) return '-';
        // Evita problemas de fuso horário ao criar data apenas para formatação visual
        const [year, month, day] = dateString.split('-');
        return `${day}/${month}/${year}`;
    }

    function setText(id, value, colorClass = null) {
        const el = document.getElementById(id);
        if (el) {
            el.textContent = formatCurrency(value);
            if (colorClass) el.classList.add(colorClass); // Adiciona classe se necessário
        }
    }

    // --- MOCK DATA (Dados Simulados) ---
    function mockApiCall(startDate, endDate) {
        return new Promise(resolve => {
            setTimeout(() => {
                resolve({
                    kpi: {
                        revenue: 58400.00,
                        expense: 35200.00,
                        balance: 23200.00,
                        averageTicket: 1460.00, // Ticket Médio
                        totalSales: 40
                    },
                    defaults: [
                        { name: 'Startup Beta Tech', dueDate: '2025-10-05', daysOverdue: 15, amount: 1500.00 },
                        { name: 'Consultoria Inova', dueDate: '2025-10-12', daysOverdue: 8, amount: 2250.50 },
                    ],
                    cashflow: [
                        { category: 'Assinaturas / Mensalidades', type: 'in', amount: 40000.00 },
                        { category: 'Serviços Avulsos', type: 'in', amount: 18400.00 },
                        { category: 'Infraestrutura Cloud', type: 'out', amount: 12000.00 },
                        { category: 'Folha de Pagamento', type: 'out', amount: 18000.00 },
                        { category: 'Marketing', type: 'out', amount: 5200.00 },
                    ]
                });
            }, 800);
        });
    }
});