import { ApiService } from './apiService.js';
document.addEventListener('DOMContentLoaded', () => {
    // VARIÁVEL DE SIMULAÇÃO
    const USER_DATA = {
        name: 'Admin Global',
        level: 'Administrador'
    };

    const userId = localStorage.getItem('userId');
    const userGroup = localStorage.getItem('userGroup');

    if (!userGroup || !userId) {
        alert('Usuário não autenticado. Por favor, faça login novamente.');
        window.location.href = '/login';
        return;
    }

    if (userGroup != 'admin') {
        window.location.href = '/relatorios';
    }

    const IS_ADMIN = USER_DATA.level === 'Administrador';

    // API ENDPOINT
    const EXPORT_PDF_URL = 'http://127.0.0.1:5400/api/relatorio/exportar-pdf';

    // --- ELEMENTOS DE ESTRUTURA E FILTRO ---
    const userDisplayName = document.getElementById('user-display-name');
    const aiInputField = document.getElementById('ai-input-field');
    const aiSendButton = document.getElementById('ai-send-button');
    const aiInsightButton = document.getElementById('ai-insight-button');
    const aiForecastButton = document.getElementById('ai-forecast-button');
    const aiInsightText = document.getElementById('ai-insight-text');
    const accessWarning = document.getElementById('access-warning');

    const reportFilterForm = document.getElementById('report-filter-form');
    const companyContainer = document.getElementById('filter-companies-container');
    const companyError = document.getElementById('company-selection-error');
    const selectAllCheckbox = document.getElementById('company-all');
    const companyCheckboxes = document.querySelectorAll('.company-checkbox');

    const filterDateStart = document.getElementById('filter-date-start');
    const filterDateEnd = document.getElementById('filter-date-end');
    const filterStatus = document.getElementById('filter-status');
    const filterCategory = document.getElementById('filter-category');

    // --- ELEMENTOS DE RESULTADO ---
    const reportHeader = document.getElementById('report-header');
    const reportTitle = document.getElementById('report-title');
    const reportSubtitle = document.getElementById('report-subtitle');
    const reportPlaceholder = document.getElementById('report-placeholder');
    const reportTableContainer = document.getElementById('report-table-container');
    const reportTableBody = document.getElementById('report-table-body');
    const reportTableTotal = document.getElementById('report-table-total');
    const reportChartContainer = document.getElementById('report-chart-container');
    const chartCanvas = document.getElementById('myReportChart');

    // --- VARIÁVEIS DE ESTADO ---
    let myChart = null;
    let currentReportType = null;
    let currentReportData = null;


    // 1. Configurações Iniciais
    userDisplayName.textContent = `${USER_DATA.name} (${USER_DATA.level})`;
    setupAccessControl();
    setDefaultDates();

    function setDefaultDates() {
        const today = new Date();
        const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
        const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);

        if (filterDateStart && filterDateEnd) {
            filterDateStart.value = firstDay.toISOString().split('T')[0];
            filterDateEnd.value = lastDay.toISOString().split('T')[0];
        }
    }


    // 2. Controla a permissão da Barra de Comando
    function setupAccessControl() {
        if (IS_ADMIN) {
            accessWarning.classList.add('hidden');
        } else {
            aiInputField.disabled = true;
            aiSendButton.disabled = true;
            aiInsightButton.disabled = true;
            aiForecastButton.disabled = true;
            accessWarning.textContent = `A filtragem dinâmica e comandos avançados são restritos ao nível Administrador.`;
            accessWarning.classList.remove('hidden');
        }
    }

    // 3. Função para Lidar com o Download Detalhado (CHAMADA REAL AO FLASK)
    async function handleDownloadDetail(reportType) {
        if (!IS_ADMIN) {
            alert(`Acesso Negado: A exportação de dados detalhados é restrita ao Administrador.`);
            return;
        }

        const selectedCompanyElements = document.querySelectorAll('.company-checkbox:checked');
        const companyIds = Array.from(selectedCompanyElements).map(cb => cb.value);
        const companyNames = Array.from(selectedCompanyElements).map(cb => cb.nextElementSibling.textContent.trim());
        const formData = {
            reportType: reportType,
            dateStart: filterDateStart.value,
            dateEnd: filterDateEnd.value,
            status: filterStatus.value,
            categoryId: filterCategory.value,
            categoryName: filterCategory.options[filterCategory.selectedIndex].text,
            companyIds: companyIds,
            companyNames: companyNames
        };
        if (formData.companyIds.length === 0) {
            alert('Por favor, selecione ao menos uma empresa para gerar o PDF.');
            companyError.classList.remove('hidden');
            companyContainer.style.borderColor = 'var(--btn-danger-bg)';
            return;
        } else {
            companyError.classList.add('hidden');
            companyContainer.style.borderColor = 'var(--border-input)';
        }

        const originalButtonContent = aiSendButton.innerHTML;
        aiSendButton.disabled = true;
        aiInsightButton.disabled = true;
        aiForecastButton.disabled = true;
        aiInputField.disabled = true;
        aiSendButton.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Gerando PDF...`;

        try {
            const response = await fetch(EXPORT_PDF_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            });
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({ error: "Erro desconhecido na comunicação com o Flask." }));
                throw new Error(errorData.error || `Erro HTTP: ${response.status}`);
            }
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.style.display = 'none';
            a.href = url;
            a.download = `Relatorio_${reportType}.pdf`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
            aiInsightText.innerHTML = `<strong>Acrova AI:</strong> O relatório **${reportType.replace(/_/g, ' ')}** foi baixado com sucesso.`;

        } catch (error) {
            console.error('Erro no download do PDF:', error);
            aiInsightText.innerHTML = `<strong>Erro Crítico no PDF:</strong> Falha na comunicação com o servidor. Detalhe: ${error.message}`;

        } finally {
            if (IS_ADMIN) {
                aiSendButton.disabled = false;
                aiInsightButton.disabled = false;
                aiForecastButton.disabled = false;
                aiInputField.disabled = false;
            }
            aiSendButton.innerHTML = `<i class="fa-solid fa-magnifying-glass-chart"></i> Analisar / Filtrar`;
        }
    }


    // 5. Lógica de Envio de Comando (Geral para Input e Botões)
    async function processCommand(command) {
        const userCommand = command.trim();
        if (!userCommand || !IS_ADMIN) return;

        aiSendButton.disabled = true;
        aiInsightButton.disabled = true;
        aiForecastButton.disabled = true;
        aiInputField.disabled = true;

        let processingButton = document.activeElement;
        if (processingButton.id !== 'ai-send-button' && processingButton.id !== 'ai-insight-button' && processingButton.id !== 'ai-forecast-button') {
            processingButton = aiSendButton;
        }
        const originalButtonText = processingButton.innerHTML;
        processingButton.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Processando...`;


        if (aiInputField.value !== userCommand) {
            aiInputField.value = userCommand;
        }

        try {
            const response = await fetch('http://127.0.0.1:5400/api/chatbot', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ message: userCommand })
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                const errorMessage = errorData.error || `Erro HTTP ${response.status}`;
                throw new Error(errorMessage);
            }

            const data = await response.json();
            if (data.error) {
                throw new Error(data.error);
            }

            aiInsightText.innerHTML = data.response.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

        } catch (error) {
            console.error('Erro na análise da IA:', error);
            aiInsightText.innerHTML = `<strong>Ocorreu um erro de comunicação com a Acrova AI.</strong>
                                       <br/><br/>
                                       Verifique o console (F12) e confirme se o servidor Flask está rodando e se a chave de API no arquivo \`ia_agent.py\` é válida.
                                       <br/><br/>
                                       <span style="color: #999; font-size: 0.8em;">Detalhe: ${error.message}</span>`;
        } finally {
            if (IS_ADMIN) {
                aiSendButton.disabled = false;
                aiInsightButton.disabled = false;
                aiForecastButton.disabled = false;
                aiInputField.disabled = false;
            }
            processingButton.innerHTML = originalButtonText;

            if (processingButton.id === 'ai-send-button') {
                aiInputField.value = '';
            }
        }
    }


    async function renderReport(reportType, formData) {

        // --- 1. LIMPEZA E PREPARAÇÃO ---
        if (typeof myChart !== 'undefined' && myChart) myChart.destroy();

        // Referências aos elementos HTML
        const tableHeadRow = document.getElementById('report-table-body').previousElementSibling.firstElementChild;
        const footerRow = document.querySelector('.data-table-footer') || document.querySelector('tfoot tr');
        const reportTableBody = document.getElementById('report-table-body');
        const reportTableContainer = document.getElementById('report-table-container');
        const reportChartContainer = document.getElementById('report-chart-container');
        const reportPlaceholder = document.getElementById('report-placeholder');
        const reportHeader = document.getElementById('report-header');
        const reportSubtitle = document.getElementById('report-subtitle');
        const reportTitle = document.getElementById('report-title');

        // Limpa conteúdo anterior
        tableHeadRow.innerHTML = '';
        reportTableBody.innerHTML = '';

        // Esconde tudo inicialmente
        reportTableContainer.classList.add('hidden');
        reportChartContainer.classList.add('hidden');
        reportPlaceholder.classList.add('hidden');

        // --- RESET CRÍTICO DE ELEMENTOS DE TOTAL ---
        // 1. Esconde a barra externa (usada apenas no relatório de Tendência)
        const externalTotalDiv = document.getElementById('report-external-total-bar');
        if (externalTotalDiv) externalTotalDiv.style.display = 'none';

        // 2. Restaura o rodapé padrão da tabela (usado nos outros relatórios)
        if (footerRow) {
            footerRow.style.display = ''; 
            footerRow.innerHTML = `
                <td class="text-left font-bold p-2">Total</td>
                <td id="report-table-total" class="text-right font-bold p-2">R$ 0,00</td>
            `;
        }

        // Reinicia variáveis globais de estado
        currentReportType = null;
        currentReportData = null;

        // --- 2. RECUPERAÇÃO DE FILTROS ---
        const dateStart = formData.get('dateStart');
        const dateEnd = formData.get('dateEnd');
        const categoryId = formData.get('categoryId');
        const status = formData.get('status');

        // Formatação de Strings
        const fDateStart = dateStart ? new Date(dateStart + 'T00:00:00').toLocaleDateString('pt-BR') : 'N/I';
        const fDateEnd = dateEnd ? new Date(dateEnd + 'T00:00:00').toLocaleDateString('pt-BR') : 'N/I';
        
        // Atualiza Subtítulo e mostra Header
        if (reportSubtitle) reportSubtitle.textContent = `Período de ${fDateStart} até ${fDateEnd}`;
        if (reportHeader) reportHeader.classList.remove('hidden');

        const selectedCompanies = document.querySelectorAll('.company-checkbox:checked');
        const labels = Array.from(selectedCompanies).map(cb => cb.nextElementSibling.textContent.trim());
        const enterpriseIds = Array.from(selectedCompanies).map(cb => cb.value);


        // =========================================================
        // CENÁRIO A: RANKING DE FATURAMENTO
        // =========================================================
        if (reportType === 'ranking_faturamento') {
            reportChartContainer.classList.remove('hidden');
            reportTableContainer.classList.remove('hidden');

            if (reportTitle) reportTitle.textContent = `Ranking de Faturamento (${labels.length} Empresas)`;

            // --- CABEÇALHO FIXO (2 Colunas Fixas: Pos e Empresa) ---
            tableHeadRow.innerHTML = `
                <th class="p-2 text-left sticky left-0 bg-gray-50 z-20 border-r" style="min-width: 60px;">Pos</th>
                <th class="p-2 text-left sticky left-[60px] bg-gray-50 z-20 border-r">Empresa</th>
                <th class="text-right p-2">Faturamento</th>
                <th class="text-right p-2">Saídas</th>
                <th class="text-right p-2">Saldo</th>
            `;

            // Ajuste do Rodapé Padrão (Colspan 4 para alinhar o valor na última coluna)
            const footerTotalCell = footerRow ? footerRow.firstElementChild : null;
            if (footerTotalCell) footerTotalCell.colSpan = 4;

            // Busca Dados
            const itemData = { 'startDate': dateStart, 'endDate': dateEnd, 'enterprises': enterpriseIds };
            const apiService = new ApiService('https://megaware.incubadora.shop/incubadora/financial');
            const response = await apiService.generic("getRankingEnterprises", itemData);
            const rankingData = response.data.ranking;
            const summaryData = response.data.summary;

            // Renderiza Gráfico
            const ctx = document.getElementById('myReportChart').getContext('2d');
            myChart = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: rankingData.map(d => d.TradeName),
                    datasets: [
                        { label: 'Faturamento', data: rankingData.map(d => d.Entradas), backgroundColor: '#10B981', barPercentage: 0.6 },
                        { label: 'Despesas', data: rankingData.map(d => d.Saidas), backgroundColor: '#EF4444', barPercentage: 0.6 }
                    ]
                },
                options: { responsive: true, maintainAspectRatio: false, indexAxis: 'y', scales: { x: { beginAtZero: true } } }
            });

            // Renderiza Tabela (Com classes Sticky nas células correspondentes)
            let tableRows = '';
            rankingData.forEach((emp, index) => {
                const corSaldo = emp.Saldo >= 0 ? 'green' : 'red';
                tableRows += `
                <tr>
                    <td data-label="Pos" style="font-weight:bold;" class="sticky left-0 bg-white z-10 border-r">${index + 1}º</td>
                    <td data-label="Empresa" class="sticky left-[60px] bg-white z-10 border-r">${emp.TradeName}</td>
                    <td data-label="Faturamento" class="text-right" style="color: green;">${formatarMoeda(emp.Entradas)}</td>
                    <td data-label="Saídas" class="text-right" style="color: red;">${formatarMoeda(emp.Saidas)}</td>
                    <td data-label="Saldo" class="text-right" style="font-weight: 600; color: ${corSaldo};">${formatarMoeda(emp.Saldo)}</td>
                </tr>`;
            });
            reportTableBody.innerHTML = tableRows;
            
            // Atualiza Total no Rodapé Padrão
            const cellTotal = document.getElementById('report-table-total');
            if (cellTotal) cellTotal.textContent = formatarMoeda(summaryData.total_entradas);
            
            currentReportType = 'ranking_faturamento';


        // =========================================================
        // CENÁRIO B: COMPARATIVO DE TENDÊNCIA
        // =========================================================
        } else if (reportType === 'comparativo_tendencia') {
            reportChartContainer.classList.remove('hidden');
            reportTableContainer.classList.remove('hidden');

            const itemData = {
                'enterprises': enterpriseIds,
                'startDate': resetarDia(dateStart, '01'),
                'endDate': resetarDia(dateEnd, '28')
            };

            const apiService = new ApiService('https://megaware.incubadora.shop/incubadora/financial');
            const response = await apiService.generic("getCashTrend", itemData);
            const companiesData = response.data;

            if (reportTitle) reportTitle.textContent = `Tendência de Caixa (${companiesData.length} Empresas)`;

            // Processa Dados (Agrupa Períodos)
            let allPeriodsSet = new Set();
            companiesData.forEach(company => {
                if (company.trend && Array.isArray(company.trend)) company.trend.forEach(item => allPeriodsSet.add(item.Periodo));
            });
            const sortedPeriods = Array.from(allPeriodsSet).sort((a, b) => {
                const [mesA, anoA] = a.split('/').map(Number);
                const [mesB, anoB] = b.split('/').map(Number);
                return (anoA - anoB) || (mesA - mesB);
            });

            // Cria Datasets do Gráfico
            const colors = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#6366F1'];
            const datasets = companiesData.map((company, index) => {
                const dataValues = sortedPeriods.map(periodoLabel => {
                    const trendItem = company.trend.find(t => t.Periodo === periodoLabel);
                    return trendItem ? parseFloat(trendItem.Saldo) : 0.0;
                });
                return {
                    label: company.TradeName,
                    data: dataValues,
                    borderColor: colors[index % colors.length],
                    backgroundColor: 'transparent',
                    tension: 0.3, pointRadius: 4, borderWidth: 2
                };
            });

            // --- CABEÇALHO FIXO (1 Coluna Fixa: Período) ---
            let headerHTML = `<th class="p-2 text-left bg-gray-50 sticky left-0 z-20 border-r">Período</th>`;
            companiesData.forEach(emp => {
                headerHTML += `<th class="text-right p-2 min-w-[120px]">${emp.TradeName}</th>`;
            });
            tableHeadRow.innerHTML = headerHTML;

            // --- OCULTA RODAPÉ PADRÃO (Não serve para muitas colunas) ---
            if (footerRow) footerRow.style.display = 'none';

            // --- ATIVA BARRA DE TOTAL EXTERNA ---
            let totalFinalAcumulado = companiesData.reduce((acc, company) => {
                const saldoFinal = company.summary && company.summary.saldo_final ? parseFloat(company.summary.saldo_final) : 0;
                return acc + saldoFinal;
            }, 0);

            if (!externalTotalDiv) {
                const div = document.createElement('div');
                div.id = 'report-external-total-bar';
                div.className = 'report-total-bar'; // Classe CSS definida anteriormente
                reportTableContainer.after(div);
            }
            const divTotal = document.getElementById('report-external-total-bar');
            divTotal.style.display = 'flex';
            divTotal.innerHTML = `
                <span class="label">Saldo Acumulado (Todas as Empresas)</span>
                <span class="value">${formatarMoeda(totalFinalAcumulado)}</span>
            `;

            // Renderiza Gráfico
            const ctx = document.getElementById('myReportChart').getContext('2d');
            myChart = new Chart(ctx, {
                type: 'line',
                data: { labels: sortedPeriods, datasets: datasets },
                options: {
                    responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
                    plugins: { tooltip: { callbacks: { label: function (c) { return (c.dataset.label || '') + ': ' + formatarMoeda(c.parsed.y); } } } },
                    scales: { y: { beginAtZero: false, ticks: { callback: function (v) { return formatarMoeda(v); } } }, x: { grid: { display: false } } }
                }
            });

            // Renderiza Tabela (Com sticky na coluna Período)
            let tableRows = '';
            sortedPeriods.forEach((period, periodIndex) => {
                let rowHTML = `<tr><td data-label="Período" class="font-medium p-2 border-b sticky left-0 bg-white z-10 border-r">${period}</td>`;
                datasets.forEach(dataset => {
                    const val = dataset.data[periodIndex];
                    const colorClass = val >= 0 ? 'text-green-600' : 'text-red-600';
                    rowHTML += `<td data-label="${dataset.label}" class="text-right ${colorClass} p-2 border-b">${formatarMoeda(val)}</td>`;
                });
                rowHTML += `</tr>`;
                tableRows += rowHTML;
            });
            reportTableBody.innerHTML = tableRows;
            currentReportType = 'comparativo_tendencia';


        // =========================================================
        // CENÁRIO C: RELATÓRIOS CONSOLIDADOS (Fluxo / Balanço)
        // =========================================================
        } else {
            // --- CABEÇALHO FIXO (1 Coluna Fixa: Descrição) ---
            tableHeadRow.innerHTML = `
                <th class="text-left sticky left-0 bg-gray-50 z-20 border-r">Descrição</th>
                <th class="text-right">Entradas</th>
                <th class="text-right">Saídas</th>
                <th class="text-right">Saldo</th>
            `;

            const apiService = new ApiService('https://megaware.incubadora.shop/incubadora/financial');
            let apiResponse = {};
            let reportTitleText = "";

            if (labels.length > 1) {
                reportTitleText = `Fluxo de Caixa Consolidado (Global - ${labels.length} Empresas)`;
                const itemData = { 'enterprises': enterpriseIds, 'startDate': dateStart, 'endDate': dateEnd };
                const response = await apiService.generic("getCashFlowGlobalCategory", itemData);
                apiResponse = response.data;
            } else {
                const companyName = labels[0] || "Empresa Selecionada";
                reportTitleText = `Fluxo de Caixa por Categoria - ${companyName}`;
                const itemData = { 'enterpriseId': enterpriseIds[0], 'startDate': dateStart, 'endDate': dateEnd };
                const response = await apiService.generic("getCashFlow", itemData);
                apiResponse = response.data;
            }

            if (reportTitle) reportTitle.textContent = reportTitleText;
            reportTableContainer.classList.remove('hidden');

            let totalEntradas = 0;
            let totalSaidas = 0;
            let totalSaldo = 0;

            const lineItems = apiResponse.map(item => {
                const entradas = parseFloat(item.Entradas || 0);
                const saidas = parseFloat(item.Saidas || 0);
                const saldo = parseFloat(item.Saldo || 0);
                totalEntradas += entradas;
                totalSaidas += saidas;
                totalSaldo += saldo;
                return { desc: item.Description, entradas, saidas, saldo };
            });

            // Renderiza Tabela (Com sticky na coluna Descrição)
            reportTableBody.innerHTML = lineItems.map(item => `
                <tr>
                    <td data-label="Descrição" class="text-left font-medium text-gray-700 sticky left-0 bg-white z-10 border-r">${item.desc}</td>
                    <td data-label="Entradas" class="text-right text-blue-600">${item.entradas > 0 ? formatarMoeda(item.entradas) : '-'}</td>
                    <td data-label="Saídas" class="text-right text-red-600">${item.saidas > 0 ? formatarMoeda(item.saidas) : '-'}</td>
                    <td data-label="Saldo" class="text-right font-bold" style="color: ${item.saldo >= 0 ? 'green' : 'red'}">${formatarMoeda(item.saldo)}</td>
                </tr>
            `).join('');

            // Ajuste de Rodapé (Sticky também no label "TOTAIS" para não sumir ao rolar)
            if (footerRow) {
                footerRow.innerHTML = `
                    <td class="font-bold text-left sticky left-0 bg-gray-50 z-20 border-r border-t-2">TOTAIS</td>
                    <td data-label="Tot. Entradas" class="text-right font-bold text-blue-800 border-t-2">${formatarMoeda(totalEntradas)}</td>
                    <td data-label="Tot. Saídas" class="text-right font-bold text-red-800 border-t-2">${formatarMoeda(totalSaidas)}</td>
                    <td data-label="Tot. Saldo" class="text-right font-bold border-t-2" style="color: ${totalSaldo >= 0 ? 'green' : 'red'}">
                        ${formatarMoeda(totalSaldo)}
                    </td>
                `;
            }
        }
    }

    // async function renderReport(reportType, formData) {

    //     // --- Configuração Inicial (Mantida) ---
    //     if (typeof myChart !== 'undefined' && myChart) myChart.destroy();

    //     const reportTableContainer = document.getElementById('report-table-container');
    //     const reportChartContainer = document.getElementById('report-chart-container');
    //     const reportPlaceholder = document.getElementById('report-placeholder');
    //     const tableHeadRow = document.getElementById('report-table-body').previousElementSibling.firstElementChild;
    //     const footerTotalCell = document.querySelector('.data-table-footer td');
    //     const reportTableBody = document.getElementById('report-table-body'); // Garante a referência
    //     const reportTableTotal = document.getElementById('report-table-total'); // Garante a referência

    //     // Reset de visibilidade
    //     reportTableContainer.classList.add('hidden');
    //     reportChartContainer.classList.add('hidden');
    //     reportPlaceholder.classList.add('hidden');

    //     currentReportType = null;
    //     currentReportData = null;

    //     // --- Filtros e Títulos (Mantido) ---
    //     const dateStart = formData.get('dateStart');
    //     const dateEnd = formData.get('dateEnd');
    //     const status = formData.get('status');
    //     const categoryId = formData.get('categoryId');

    //     const fDateStart = dateStart ? new Date(dateStart + 'T00:00:00').toLocaleDateString('pt-BR') : 'N/I';
    //     const fDateEnd = dateEnd ? new Date(dateEnd + 'T00:00:00').toLocaleDateString('pt-BR') : 'N/I';
    //     const fStatus = status !== 'todos' ? ` | Status: ${status}` : '';
    //     // Lógica segura para pegar texto do select
    //     let categoryText = categoryId;
    //     if (typeof filterCategory !== 'undefined' && filterCategory.options && filterCategory.selectedIndex >= 0) {
    //         categoryText = filterCategory.options[filterCategory.selectedIndex].text;
    //     }
    //     const fCategory = categoryId !== 'todas' ? ` | Categoria: ${categoryText}` : '';

    //     if (typeof reportSubtitle !== 'undefined') {
    //         reportSubtitle.textContent = `Período de ${fDateStart} até ${fDateEnd}${fStatus}${fCategory}`;
    //     }
    //     if (typeof reportHeader !== 'undefined') {
    //         reportHeader.classList.remove('hidden');
    //     }

    //     const selectedCompanies = document.querySelectorAll('.company-checkbox:checked');
    //     const labels = Array.from(selectedCompanies).map(cb => cb.nextElementSibling.textContent.trim());
    //     const enterpriseIds = Array.from(selectedCompanies).map(cb => cb.value);

    //     // =========================================================
    //     // 1. RANKING DE FATURAMENTO (Mantido como estava)
    //     // =========================================================
    //     if (reportType === 'ranking_faturamento') {
    //         reportChartContainer.classList.remove('hidden');
    //         reportTableContainer.classList.remove('hidden');

    //         if (typeof reportTitle !== 'undefined') reportTitle.textContent = `Ranking de Faturamento (${labels.length} Empresas)`;

    //         tableHeadRow.innerHTML = `
    //         <th class="p-2 text-left">Pos</th>
    //         <th class="p-2 text-left">Empresa</th>
    //         <th class="text-right p-2">Faturamento</th>
    //         <th class="text-right p-2">Saídas</th>
    //         <th class="text-right p-2">Saldo</th>
    //     `;
    //         if (footerTotalCell) footerTotalCell.colSpan = 5;

    //         const itemData = { 'startDate': dateStart, 'endDate': dateEnd, 'enterprises': enterpriseIds };

    //         // Chamada API real (Mantida)
    //         const apiService = new ApiService('https://megaware.incubadora.shop/incubadora/financial');
    //         const response = await apiService.generic("getRankingEnterprises", itemData);
    //         const rankingData = response.data.ranking;
    //         const summaryData = response.data.summary;

    //         // Gráfico Ranking
    //         const ctx = document.getElementById('myReportChart').getContext('2d');
    //         myChart = new Chart(ctx, {
    //             type: 'bar',
    //             data: {
    //                 labels: rankingData.map(d => d.TradeName),
    //                 datasets: [{
    //                     label: 'Faturamento',
    //                     data: rankingData.map(d => d.Entradas),
    //                     backgroundColor: '#10B981',
    //                     barPercentage: 0.6
    //                 },
    //                 {
    //                     label: 'Despesas',
    //                     data: rankingData.map(d => d.Saidas),
    //                     backgroundColor: '#EF4444',
    //                     barPercentage: 0.6
    //                 }
    //                 ]
    //             },
    //             options: {
    //                 responsive: true,
    //                 maintainAspectRatio: false,
    //                 indexAxis: 'y',
    //                 scales: { x: { beginAtZero: true } }
    //             }
    //         });

    //         // Tabela Ranking
    //         let tableRows = '';
    //         rankingData.forEach((emp, index) => {
    //             const corSaldo = emp.Saldo >= 0 ? 'green' : 'red';
    //             tableRows += `
    //         <tr>
    //             <td style="font-weight:bold;">${index + 1}º</td>
    //             <td>${emp.TradeName}</td>
    //             <td class="text-right" style="color: green;">${emp.Entradas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
    //             <td class="text-right" style="color: red;">${emp.Saidas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
    //             <td class="text-right" style="font-weight: 600; color: ${corSaldo};">${emp.Saldo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
    //         </tr>`;
    //         });

    //         reportTableBody.innerHTML = tableRows;
    //         reportTableTotal.textContent = summaryData.total_entradas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    //         currentReportType = 'ranking_faturamento';

    //     } else if (reportType === 'comparativo_tendencia') {
    //         reportChartContainer.classList.remove('hidden');
    //         reportTableContainer.classList.remove('hidden');

    //         const itemData = {
    //             'enterprises': enterpriseIds,
    //             'startDate': resetarDia(dateStart, '01'),
    //             'endDate': resetarDia(dateEnd, '28')
    //         };

    //         // console.log("Item Data Sent to API:", itemData);
    //         const apiService = new ApiService('https://megaware.incubadora.shop/incubadora/financial');
    //         const response = await apiService.generic("getCashTrend", itemData);

    //         // Dados vindos da API (Array de empresas)
    //         const companiesData = response.data;

    //         if (typeof reportTitle !== 'undefined') {
    //             reportTitle.textContent = `Tendência de Caixa (${companiesData.length} Empresas)`;
    //         }

    //         // --- 1. PROCESSAMENTO E NORMALIZAÇÃO DOS DADOS ---

    //         // Passo A: Descobrir todos os períodos únicos (Eixo X) presentes em todas as empresas
    //         let allPeriodsSet = new Set();
    //         companiesData.forEach(company => {
    //             if (company.trend && Array.isArray(company.trend)) {
    //                 company.trend.forEach(item => allPeriodsSet.add(item.Periodo));
    //             }
    //         });

    //         // Passo B: Converter em array e ordenar cronologicamente (MM/AAAA)
    //         const sortedPeriods = Array.from(allPeriodsSet).sort((a, b) => {
    //             const [mesA, anoA] = a.split('/').map(Number);
    //             const [mesB, anoB] = b.split('/').map(Number);
    //             // Compara ano primeiro, depois mês
    //             return (anoA - anoB) || (mesA - mesB);
    //         });

    //         // Passo C: Preparar os Datasets para o Gráfico (Alinhar dados com os períodos ordenados)
    //         const colors = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#6366F1'];

    //         const datasets = companiesData.map((company, index) => {
    //             // Mapeia os valores baseados na ordem de sortedPeriods
    //             // Se a empresa não tiver movimento naquele mês, retorna 0
    //             const dataValues = sortedPeriods.map(periodoLabel => {
    //                 const trendItem = company.trend.find(t => t.Periodo === periodoLabel);
    //                 return trendItem ? parseFloat(trendItem.Saldo) : 0.0;
    //             });

    //             return {
    //                 label: company.TradeName,
    //                 data: dataValues,
    //                 borderColor: colors[index % colors.length],
    //                 backgroundColor: 'transparent',
    //                 tension: 0.3, // Curva suave
    //                 pointRadius: 4,
    //                 borderWidth: 2
    //             };
    //         });


    //         // --- 2. RENDERIZAR CABEÇALHO DA TABELA ---

    //         // Coluna Fixa + Nome de cada Empresa
    //         let headerHTML = `<th class="p-2 text-left">Período</th>`;
    //         companiesData.forEach(emp => {
    //             headerHTML += `<th class="text-right p-2">${emp.TradeName}</th>`;
    //         });
    //         tableHeadRow.innerHTML = headerHTML;

    //         // Ajusta footer (colspan = data + numero de empresas)
    //         if (footerTotalCell) footerTotalCell.colSpan = companiesData.length + 1;


    //         // --- 3. RENDERIZAR GRÁFICO (Chart.js) ---

    //         // Se já houver um gráfico instanciado, destrua-o antes de criar o novo (boa prática)
    //         if (typeof myChart !== 'undefined' && myChart) {
    //             myChart.destroy();
    //         }

    //         const ctx = document.getElementById('myReportChart').getContext('2d');
    //         myChart = new Chart(ctx, {
    //             type: 'line',
    //             data: {
    //                 labels: sortedPeriods, // Eixo X (Jan/2025, Fev/2025...)
    //                 datasets: datasets     // Dados processados acima
    //             },
    //             options: {
    //                 responsive: true,
    //                 maintainAspectRatio: false,
    //                 interaction: {
    //                     mode: 'index', // Tooltip mostra todas as empresas do mês ao passar o mouse
    //                     intersect: false,
    //                 },
    //                 plugins: {
    //                     tooltip: {
    //                         callbacks: {
    //                             label: function (context) {
    //                                 let label = context.dataset.label || '';
    //                                 if (label) {
    //                                     label += ': ';
    //                                 }
    //                                 if (context.parsed.y !== null) {
    //                                     label += new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(context.parsed.y);
    //                                 }
    //                                 return label;
    //                             }
    //                         }
    //                     }
    //                 },
    //                 scales: {
    //                     y: {
    //                         beginAtZero: false,
    //                         grid: { color: '#e5e7eb' },
    //                         ticks: {
    //                             callback: function (value) {
    //                                 return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
    //                             }
    //                         }
    //                     },
    //                     x: {
    //                         grid: { display: false }
    //                     }
    //                 }
    //             }
    //         });


    //         // --- 4. RENDERIZAR CORPO DA TABELA (Matriz Mês x Empresa) ---

    //         let tableRows = '';

    //         // Loop pelas linhas (Meses)
    //         sortedPeriods.forEach((period, periodIndex) => {
    //             let rowHTML = `<tr><td class="font-medium p-2 border-b">${period}</td>`;

    //             // Loop pelas colunas (Empresas) usando o dataset já processado
    //             datasets.forEach(dataset => {
    //                 const val = dataset.data[periodIndex]; // Pega o valor correspondente ao mês atual
    //                 const colorClass = val >= 0 ? 'text-green-600' : 'text-red-600';

    //                 // Formata valor ou mostra traço se for exatamente zero (opcional, aqui deixei formatado)
    //                 const valFormatted = val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    //                 rowHTML += `<td class="text-right ${colorClass} p-2 border-b">${valFormatted}</td>`;
    //             });

    //             rowHTML += `</tr>`;
    //             tableRows += rowHTML;
    //         });

    //         // Cálculo do Footer: Soma do Saldo Final de todas as empresas (último dado disponível)
    //         // Nota: Pegamos o saldo final que vem no objeto 'summary' da API para garantir precisão, 
    //         // ou somamos o último ponto do gráfico. Abaixo uso o summary para ser mais exato.
    //         let totalFinalAcumulado = companiesData.reduce((acc, company) => {
    //             const saldoFinal = company.summary && company.summary.saldo_final ? parseFloat(company.summary.saldo_final) : 0;
    //             return acc + saldoFinal;
    //         }, 0);

    //         reportTableBody.innerHTML = tableRows;
    //         reportTableTotal.textContent = totalFinalAcumulado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    //         currentReportType = 'comparativo_tendencia';
    //         // =========================================================
    //         // 3. RELATÓRIOS CONSOLIDADOS (Mantido o padrão de 2 colunas)
    //         // =========================================================
    //     } else {
    //         // ---------------------------------------------------------
    //         // 1. Configuração do Cabeçalho (4 Colunas)
    //         // ---------------------------------------------------------
    //         tableHeadRow.innerHTML = `
    //     <th class="text-left">Descrição</th>
    //     <th class="text-right">Entradas</th>
    //     <th class="text-right">Saídas</th>
    //     <th class="text-right">Saldo</th>
    // `;

    //         // Função auxiliar para formatar moeda (para não repetir código)
    //         const toBRL = (val) => val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    //         const apiService = new ApiService('https://megaware.incubadora.shop/incubadora/financial');
    //         let apiResponse = {};
    //         let reportTitleText = "";


    //         if (labels.length > 1) {
    //             // --- CENÁRIO: MÚLTIPLAS EMPRESAS (Consolidado Global) ---
    //             reportTitleText = `Fluxo de Caixa Consolidado (Global - ${labels.length} Empresas)`;
    //             const itemData = {
    //                 'enterprises': enterpriseIds,
    //                 'startDate': dateStart,
    //                 'endDate': dateEnd
    //             };
    //             console.log("Item Data Sent to API:", itemData);
    //             const response = await apiService.generic("getCashFlowGlobalCategory", itemData);
    //             apiResponse = response.data;


    //         } else {
    //             // --- CENÁRIO: UMA EMPRESA (Seu JSON de exemplo) ---
    //             const companyName = labels[0] || "Empresa Selecionada";
    //             reportTitleText = `Fluxo de Caixa por Categoria - ${companyName}`; 
    //             const itemData = {
    //                 'enterpriseId': enterpriseIds[0],
    //                 'startDate': dateStart,
    //                 'endDate': dateEnd
    //             };
    //             const response = await apiService.generic("getCashFlow", itemData);
    //             apiResponse = response.data;

    //         }

    //         if (typeof reportTitle !== 'undefined') reportTitle.textContent = reportTitleText;
    //         reportTableContainer.classList.remove('hidden');

    //         // ---------------------------------------------------------
    //         // 3. Processamento e Totais
    //         // ---------------------------------------------------------
    //         let totalEntradas = 0;
    //         let totalSaidas = 0;
    //         let totalSaldo = 0;

    //         const lineItems = apiResponse.map(item => {
    //             // Converte strings para números
    //             const entradas = parseFloat(item.Entradas || 0);
    //             const saidas = parseFloat(item.Saidas || 0);
    //             const saldo = parseFloat(item.Saldo || 0); // ou (entradas - saidas)

    //             // Acumula os totais
    //             totalEntradas += entradas;
    //             totalSaidas += saidas;
    //             totalSaldo += saldo;

    //             return {
    //                 desc: item.Description,
    //                 entradas: entradas,
    //                 saidas: saidas,
    //                 saldo: saldo
    //             };
    //         });

    //         // ---------------------------------------------------------
    //         // 4. Renderização do Corpo da Tabela (4 TDs)
    //         // ---------------------------------------------------------
    //         reportTableBody.innerHTML = lineItems.map(item => `
    //     <tr>
    //         <td class="text-left font-medium text-gray-700">${item.desc}</td>

    //         <td class="text-right text-blue-600">
    //             ${item.entradas > 0 ? toBRL(item.entradas) : '-'}
    //         </td>

    //         <td class="text-right text-red-600">
    //             ${item.saidas > 0 ? toBRL(item.saidas) : '-'}
    //         </td>

    //         <td class="text-right font-bold" style="color: ${item.saldo >= 0 ? 'green' : 'red'}">
    //             ${toBRL(item.saldo)}
    //         </td>
    //     </tr>
    // `).join('');


    //         const footerRow = document.querySelector('#reportTableTotal')?.closest('tr') || document.querySelector('tfoot tr');

    //         if (footerRow) {
    //             footerRow.innerHTML = `
    //         <td class="font-bold text-left">TOTAIS</td>
    //         <td class="text-right font-bold text-blue-800">${toBRL(totalEntradas)}</td>
    //         <td class="text-right font-bold text-red-800">${toBRL(totalSaidas)}</td>
    //         <td class="text-right font-bold" style="color: ${totalSaldo >= 0 ? 'green' : 'red'}">
    //             ${toBRL(totalSaldo)}
    //         </td>
    //     `;
    //         }
    //     }
    // }

    function formatarMoeda(valor) {
        return new Intl.NumberFormat('pt-BR', {style: 'currency',currency: 'BRL'}).format(valor);
    }

    function resetarDia(dataString, dia) {
        return dataString.slice(0, 8) + dia;
    }

    // async function renderReport(reportType, formData) {

    //     // --- AJUSTE 1: Atualizar ID do gráfico para bater com seu HTML ---
    //     // De: chartCanvas
    //     // Para: document.getElementById('myReportChart')
    //     if (typeof myChart !== 'undefined' && myChart) myChart.destroy();

    //     const reportTableContainer = document.getElementById('report-table-container');
    //     const reportChartContainer = document.getElementById('report-chart-container');
    //     const reportPlaceholder = document.getElementById('report-placeholder');

    //     // --- AJUSTE 2: Selecionar a linha do cabeçalho e o footer ---
    //     // Isso permite trocar as colunas dinamicamente
    //     const tableHeadRow = document.getElementById('report-table-body').previousElementSibling.firstElementChild;
    //     // Ou se você colocou o id na tr: const tableHeadRow = document.getElementById('table-header-row');

    //     const footerTotalCell = document.querySelector('.data-table-footer td');

    //     // Reset inicial de visibilidade
    //     reportTableContainer.classList.add('hidden');
    //     reportChartContainer.classList.add('hidden');
    //     reportPlaceholder.classList.add('hidden');

    //     currentReportType = null;
    //     currentReportData = null;

    //     // --- Recuperação de Filtros ---
    //     const dateStart = formData.get('dateStart');
    //     const dateEnd = formData.get('dateEnd');
    //     const status = formData.get('status');
    //     const categoryId = formData.get('categoryId');

    //     const fDateStart = dateStart ? new Date(dateStart + 'T00:00:00').toLocaleDateString('pt-BR') : 'N/I';
    //     const fDateEnd = dateEnd ? new Date(dateEnd + 'T00:00:00').toLocaleDateString('pt-BR') : 'N/I';
    //     const fStatus = status !== 'todos' ? ` | Status: ${status}` : '';
    //     const categoryText = (typeof filterCategory !== 'undefined' && filterCategory.options)
    //         ? filterCategory.options[filterCategory.selectedIndex].text
    //         : categoryId;
    //     const fCategory = categoryId !== 'todas' ? ` | Categoria: ${categoryText}` : '';

    //     // Se tiver elemento de subtitulo no HTML, atualiza:
    //     if (typeof reportSubtitle !== 'undefined') {
    //         reportSubtitle.textContent = `Período de ${fDateStart} até ${fDateEnd}${fStatus}${fCategory}`;
    //     }
    //     if (typeof reportHeader !== 'undefined') {
    //         reportHeader.classList.remove('hidden');
    //     }

    //     const selectedCompanies = document.querySelectorAll('.company-checkbox:checked');
    //     const labels = Array.from(selectedCompanies).map(cb => cb.nextElementSibling.textContent.trim());
    //     const enterpriseIds = Array.from(selectedCompanies).map(cb => cb.value);
    //     // =========================================================
    //     // LÓGICA DO RANKING DE FATURAMENTO
    //     // =========================================================
    //     if (reportType === 'ranking_faturamento') {
    //         reportChartContainer.classList.remove('hidden');
    //         reportTableContainer.classList.remove('hidden');

    //         if (typeof reportTitle !== 'undefined') reportTitle.textContent = `Ranking de Faturamento (${labels.length} Empresas)`;

    //         // --- AJUSTE 3: Definir Cabeçalho de 5 Colunas ---
    //         tableHeadRow.innerHTML = `
    //         <th class="p-2 text-left">Pos</th>
    //         <th class="p-2 text-left">Empresa</th>
    //         <th class="text-right p-2">Faturamento</th>
    //         <th class="text-right p-2">Saídas</th>
    //         <th class="text-right p-2">Saldo</th>
    //     `;
    //         // Ajusta o colspan do rodapé para não quebrar
    //         if (footerTotalCell) footerTotalCell.colSpan = 5;

    //         // // Gerar Dados Mockados
    //         // let rankingData = labels.map(name => {
    //         //     const entradas = 10000 + Math.random() * 50000;
    //         //     const saidas = entradas * (0.4 + Math.random() * 0.5);
    //         //     return {
    //         //         name: name,
    //         //         entradas: entradas,
    //         //         saidas: saidas,
    //         //         saldo: entradas - saidas
    //         //     };
    //         // });

    //         // Ordenação
    //         // rankingData.sort((a, b) => b.entradas - a.entradas);
    //         const itemData = {'startDate': dateStart, 'endDate': dateEnd, 'enterprises': enterpriseIds};
    //         console.log('Filtro para ranking:', itemData);
    //         const apiService = new ApiService('https://megaware.incubadora.shop/incubadora/financial');
    //         const response = await apiService.generic("getRankingEnterprises", itemData);
    //         const rankingData = response.data.ranking;
    //         const summaryData = response.data.summary;
    //         // Renderizar Gráfico
    //         // --- AJUSTE 4: Usar o ID correto do HTML (myReportChart) ---
    //         const ctx = document.getElementById('myReportChart').getContext('2d');
    //         myChart = new Chart(ctx, {
    //             type: 'bar',
    //             data: {
    //                 labels: rankingData.map(d => d.TradeName),
    //                 datasets: [
    //                     {
    //                         label: 'Faturamento',
    //                         data: rankingData.map(d => d.Entradas),
    //                         backgroundColor: '#10B981',
    //                         barPercentage: 0.6
    //                     },
    //                     {
    //                         label: 'Despesas',
    //                         data: rankingData.map(d => d.Saidas),
    //                         backgroundColor: '#EF4444',
    //                         barPercentage: 0.6
    //                     }
    //                 ]
    //             },
    //             options: {
    //                 responsive: true,
    //                 maintainAspectRatio: false, // Importante para o layout
    //                 indexAxis: 'y',
    //                 scales: { x: { beginAtZero: true } }
    //             }
    //         });

    //         // Renderizar Tabela Detalhada
    //         let tableRows = '';
    //         let totalEntradasGeral = summaryData.total_entradas;

    //         rankingData.forEach((emp, index) => {
    //             const corSaldo = emp.Saldo >= 0 ? 'green' : 'red';
    //             // Assegure-se que as colunas aqui batem com o cabeçalho acima (5 colunas)
    //             tableRows += `
    //         <tr>
    //             <td style="font-weight:bold;">${index + 1}º</td>
    //             <td>${emp.TradeName}</td>
    //             <td class="text-right" style="color: green;">${emp.Entradas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
    //             <td class="text-right" style="color: red;">${emp.Saidas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
    //             <td class="text-right" style="font-weight: 600; color: ${corSaldo};">${emp.Saldo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
    //         </tr>
    //         `;
    //         });

    //         reportTableBody.innerHTML = tableRows;
    //         reportTableTotal.textContent = totalEntradasGeral.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    //         currentReportType = 'ranking_faturamento';

    //         // =========================================================
    //         // OUTROS RELATÓRIOS (Consolidado / Balanço)
    //         // =========================================================
    //     } else {

    //         // --- AJUSTE 5: Reverter Cabeçalho para 2 Colunas ---
    //         // Se não fizer isso, ao trocar de Ranking para Consolidado, a tabela fica quebrada
    //         tableHeadRow.innerHTML = `
    //         <th>Descrição</th>
    //         <th class="text-right">Valor Total</th>
    //     `;
    //         if (footerTotalCell) footerTotalCell.colSpan = 2;

    //         // Mock Genérico para Consolidado/Balanço
    //         const mockTotal = labels.length * 10000;
    //         let lineItems = [];
    //         let footerValue = 0;

    //         if (reportType === 'consolidado_fluxo_caixa') {
    //             reportTableContainer.classList.remove('hidden');
    //             if (typeof reportTitle !== 'undefined') reportTitle.textContent = `Fluxo de Caixa Consolidado (${labels.length} Empresas)`;

    //             const receitas = mockTotal * 0.75;
    //             const custos = mockTotal * 0.30;
    //             const lucro = receitas - custos;
    //             footerValue = lucro;

    //             lineItems = [
    //                 { desc: "Receitas Totais", val: receitas, color: "green" },
    //                 { desc: "Despesas Operacionais", val: -custos, color: "red" },
    //                 { desc: "Resultado Líquido", val: lucro, color: lucro >= 0 ? "green" : "red", bold: true }
    //             ];
    //             currentReportType = 'consolidado_fluxo_caixa';

    //         } else if (reportType === 'balanco_categorias') {
    //             reportTableContainer.classList.remove('hidden');
    //             if (typeof reportTitle !== 'undefined') reportTitle.textContent = `Balanço Consolidado (${labels.length} Empresas)`;

    //             const ativo = mockTotal * 1.5;
    //             const passivo = mockTotal * 0.8;
    //             const pl = ativo - passivo;
    //             footerValue = pl;

    //             lineItems = [
    //                 { desc: "Ativos", val: ativo, color: "green" },
    //                 { desc: "Passivos", val: -passivo, color: "red" },
    //                 { desc: "Patrimônio Líquido", val: pl, color: "blue", bold: true }
    //             ];
    //             currentReportType = 'balanco_categorias';
    //         }

    //         // Renderiza as linhas para os relatórios de 2 colunas
    //         reportTableBody.innerHTML = lineItems.map(item => `
    //         <tr>
    //             <td style="font-weight: ${item.bold ? 'bold' : 'normal'}">${item.desc}</td>
    //             <td class="text-right" style="color: ${item.color}; font-weight: ${item.bold ? 'bold' : 'normal'}">
    //                 ${item.val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
    //             </td>
    //         </tr>
    //     `).join('');

    //         reportTableTotal.textContent = footerValue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    //     }
    // }

    // 6. Função para renderizar o resultado (Tabela ou Gráfico)
    // function renderReport(reportType, formData) {

    //     if (myChart) myChart.destroy();
    //     reportTableContainer.classList.add('hidden');
    //     reportChartContainer.classList.add('hidden');
    //     reportPlaceholder.classList.add('hidden');
    //     currentReportType = null;
    //     currentReportData = null;

    //     const dateStart = formData.get('dateStart');
    //     const dateEnd = formData.get('dateEnd');
    //     const status = formData.get('status');
    //     const categoryId = formData.get('categoryId');
    //     const fDateStart = dateStart ? new Date(dateStart + 'T00:00:00').toLocaleDateString('pt-BR') : 'N/I';
    //     const fDateEnd = dateEnd ? new Date(dateEnd + 'T00:00:00').toLocaleDateString('pt-BR') : 'N/I';
    //     const fStatus = status !== 'todos' ? ` | Status: ${status}` : '';
    //     const fCategory = categoryId !== 'todas' ? ` | Categoria: ${filterCategory.options[filterCategory.selectedIndex].text}` : '';

    //     reportSubtitle.textContent = `Período de ${fDateStart} até ${fDateEnd}${fStatus}${fCategory}`;
    //     reportHeader.classList.remove('hidden');

    //     const selectedCompanies = document.querySelectorAll('.company-checkbox:checked');
    //     const labels = Array.from(selectedCompanies).map(cb => cb.nextElementSibling.textContent.trim());
    //     const mockBaseValue = labels.length * 10000;
    //     const mockData = labels.map((_, index) => mockBaseValue + index * 1000 + Math.random() * 5000);
    //     const total = mockData.reduce((sum, val) => sum + val, 0);

    //     currentReportData = {
    //         reportTitle: `Relatório de ${reportType.replace("_", " ")}`,
    //         companyLabels: labels,
    //         faturamentoValues: mockData.map(v => v.toFixed(2)),
    //         faturamentoTotal: total.toFixed(2),
    //         numeroEmpresas: labels.length
    //     };

    //     if (reportType === 'ranking_faturamento') {
    //         reportChartContainer.classList.remove('hidden');
    //         reportTitle.textContent = `Ranking de Faturamento (${labels.length} Empresas)`;
    //         const ctx = chartCanvas.getContext('2d');
    //         myChart = new Chart(ctx, {
    //             type: 'bar', data: { labels: labels, datasets: [{ label: 'Faturamento (R$)', data: mockData, backgroundColor: '#00C3A0' }] },
    //             options: { responsive: true, maintainAspectRatio: false, indexAxis: 'y', scales: { x: { beginAtZero: true } } }
    //         });
    //         currentReportType = 'ranking_faturamento';

    //     } else if (reportType === 'consolidado_fluxo_caixa') {
    //         reportTableContainer.classList.remove('hidden');
    //         reportTitle.textContent = `Fluxo de Caixa Consolidado (${labels.length} Empresas)`;
    //         const receitas = total * 0.75;
    //         const custos = total * 0.30;
    //         const lucroOperacional = receitas - custos;
    //         currentReportData.receitas = receitas.toFixed(2);
    //         currentReportData.custos = custos.toFixed(2);
    //         currentReportData.lucroOperacional = lucroOperacional.toFixed(2);

    //         // MUDANÇA: Adicionado 'data-label' para responsividade
    //         reportTableBody.innerHTML = `
    //             <tr>
    //                 <td data-label="Descrição">Receitas de Vendas/Serviços (Consolidado)</td>
    //                 <td data-label="Valor Total" class="text-right" style="color: green;">${receitas.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
    //             </tr>
    //             <tr>
    //                 <td data-label="Descrição">Despesas Totais (Custos Operacionais)</td>
    //                 <td data-label="Valor Total" class="text-right" style="color: red;">- ${custos.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
    //             </tr>
    //             <tr>
    //                 <td data-label="Descrição">Resultado Operacional (Líquido)</td>
    //                 <td data-label="Valor Total" class="text-right" style="color: ${lucroOperacional >= 0 ? 'green' : 'red'}; font-weight: 600;">${lucroOperacional.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
    //             </tr>
    //         `;
    //         reportTableTotal.textContent = lucroOperacional.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    //         currentReportType = 'consolidado_fluxo_caixa';

    //     } else if (reportType === 'balanco_categorias') {
    //         reportTableContainer.classList.remove('hidden');
    //         reportTitle.textContent = `Balanço Consolidado por Categoria (${labels.length} Empresas)`;
    //         const valorAtivo = total * 1.5;
    //         const valorPassivo = total * 0.8;
    //         const valorPatrimonio = valorAtivo - valorPassivo;
    //         currentReportData.ativos = valorAtivo.toFixed(2);
    //         currentReportData.passivos = valorPassivo.toFixed(2);
    //         currentReportData.patrimonioLiquido = valorPatrimonio.toFixed(2);

    //         // MUDANÇA: Adicionado 'data-label' para responsividade
    //         reportTableBody.innerHTML = `
    //             <tr>
    //                 <td data-label="Descrição">Ativos Circulantes (Bens e Direitos)</td>
    //                 <td data-label="Valor Total" class="text-right" style="color: green;">${valorAtivo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
    //             </tr>
    //             <tr>
    //                 <td data-label="Descrição">Passivos e Obrigações (Curto Prazo)</td>
    //                 <td data-label="Valor Total" class="text-right" style="color: red;">- ${valorPassivo.toLocaleString('pt-BR', { style: 'currency', 'currency': 'BRL' })}</td>
    //             </tr>
    //             <tr>
    //                 <td data-label="Descrição">Patrimônio Líquido</td>
    //                 <td data-label="Valor Total" class="text-right" style="color: ${valorPatrimonio >= 0 ? 'green' : 'red'}; font-weight: 600;">${valorPatrimonio.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
    //             </tr>
    //         `;
    //         reportTableTotal.textContent = valorPatrimonio.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    //         currentReportType = 'balanco_categorias';
    //     }
    //     return;
    //     // --- CHAMA A ANÁLISE AUTOMÁTICA ---
    //     if (currentReportType && IS_ADMIN) {
    //         aiInputField.disabled = false;
    //         aiSendButton.disabled = false;
    //         aiInsightButton.disabled = false;
    //         aiForecastButton.disabled = false;

    //         const dataString = JSON.stringify(currentReportData, null, 2);
    //         const autoSummaryPrompt = `
    //             **[Modo Agente de Análise Ativado]**
    //             O relatório a seguir foi gerado. Forneça um resumo executivo muito breve (1-2 linhas).
    //             Dados: ${dataString}
    //         `;
    //         processCommand(autoSummaryPrompt);

    //     } else if (!IS_ADMIN) {
    //         aiInsightText.innerHTML = `<strong>Acrova AI:</strong> O relatório '${reportTitle.textContent}' foi gerado.`;
    //     } else {
    //         aiInsightText.innerHTML = `<strong>Acrova AI:</strong> Gere um relatório para começar a análise.`;
    //     }
    // }

    // ===================================================================
    // 7. ATRIBUIÇÃO DE EVENTOS
    // ===================================================================

    // 1. Evento de submissão do formulário
    reportFilterForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const formData = new FormData(reportFilterForm);
        const reportType = formData.get('reportType');
        const selectedCompanies = document.querySelectorAll('.company-checkbox:checked');
        if (selectedCompanies.length === 0) {
            companyError.classList.remove('hidden');
            companyContainer.style.borderColor = 'var(--btn-danger-bg)';
            return;
        } else {
            companyError.classList.add('hidden');
            companyContainer.style.borderColor = 'var(--border-input)';
        }
        renderReport(reportType, formData);
    });

    // 3. Lógica de Limpar Filtros
    document.getElementById('filter-clear-btn').addEventListener('click', () => {
        reportFilterForm.reset();
        companyCheckboxes.forEach(cb => cb.checked = false);
        selectAllCheckbox.checked = false;

        reportPlaceholder.classList.remove('hidden');
        reportHeader.classList.add('hidden');
        reportTableContainer.classList.add('hidden');
        reportChartContainer.classList.add('hidden');

        if (myChart) myChart.destroy();

        currentReportType = null;
        currentReportData = null;

        aiInputField.disabled = true;
        aiSendButton.disabled = true;
        aiInsightButton.disabled = true;
        aiForecastButton.disabled = true;
        aiInsightText.innerHTML = `<strong>Acrova AI:</strong> Filtros limpos. Gere um novo relatório para começar a análise.`;
    });

    // 4. Botão de Exportação PDF Geral
    document.getElementById('export-pdf-btn').addEventListener('click', async () => {
        if (!currentReportType) {
            alert('Por favor, gere um relatório primeiro antes de exportar.');
            return;
        }
        await handleDownloadDetail(currentReportType);
    });

    // 5. Barra de Comando (Input e Botão)
    aiSendButton.addEventListener('click', () => {
        processCommand(aiInputField.value);
    });

    aiInputField.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            processCommand(aiInputField.value);
        }
    });

    // 6. Evento para o Botão "Gerar Insight"
    aiInsightButton.addEventListener('click', () => {
        if (!currentReportData) {
            processCommand("Gerar insight (sem dados)");
            return;
        }

        const dataString = JSON.stringify(currentReportData, null, 2);

        const fullPrompt = `
            **[Modo Agente de Análise Ativado]**
            
            Dados do Relatório Atual:
            ${dataString}
            
            **Solicitação:** Analise estes dados e me dê **um único insight** ou **destaque** (ex: a empresa com maior faturamento, a maior despesa, ou o maior contribuinte para o lucro).
            (Lembre-se da regra: seja direto, objetivo e enxuto).
        `;

        processCommand(fullPrompt);
    });


    // 7. Evento para o Botão "Previsão"
    aiForecastButton.addEventListener('click', () => {
        if (!currentReportData) {
            processCommand("Projetar faturamento (sem dados)");
            return;
        }
        const dataString = JSON.stringify(currentReportData, null, 2);
        const fullPrompt = `
            **[Modo Agente de Análise Ativado]**
            
            Dados do Relatório Atual:
            ${dataString}
            
            **Solicitação:** Gere uma "Previsão de Faturamento (Beta)" para os próximos 6 meses com base nesses dados.
            (Lembre-se da regra: seja direto, objetivo e enxuto).
        `;
        processCommand(fullPrompt);
    });

    async function carregarEmpresas() {
        try {
            // 1. Busca os dados na API
            const apiService = new ApiService('https://megaware.incubadora.shop/incubadora/enterprise');
            const response = await apiService.getAll();
            const empresas = response.data;
            // Supondo que a API retorne algo como: [{id: 1, nome: "Startup A"}, ...]

            const container = document.getElementById('filter-companies-container');

            // 2. Limpa as empresas antigas (mantendo o "Selecionar Todas" e o <hr>)
            // Removemos todos os .checkbox-group que NÃO contêm o input #company-all
            const gruposAntigos = container.querySelectorAll('.checkbox-group');
            gruposAntigos.forEach(grupo => {
                if (!grupo.querySelector('#company-all')) {
                    grupo.remove();
                }
            });

            // 3. Itera sobre os dados e cria o HTML
            empresas.forEach(empresa => {
                // Cria a div wrapper
                const divGroup = document.createElement('div');
                divGroup.className = 'checkbox-group';

                // Cria o HTML interno usando Template String para facilitar
                divGroup.innerHTML = `
                <input 
                    id="company-${empresa.Id}" 
                    name="companyIds" 
                    value="${empresa.Id}" 
                    type="checkbox" 
                    class="company-checkbox"
                >
                <label for="company-${empresa.Id}" class="form-label-checkbox">
                    ${empresa.TradeName}
                </label>
            `;

                // Adiciona ao container
                container.appendChild(divGroup);
            });

            // 4. Re-aplica a lógica de eventos (necessário pois criamos novos elementos)
            configurarEventosCheckbox();

        } catch (error) {
            console.error('Erro ao carregar empresas:', error);
            document.getElementById('filter-companies-container').innerHTML += '<p class="error">Erro ao carregar dados.</p>';
        }
    }

    // Lógica do "Selecionar Todas" e validação
    function configurarEventosCheckbox() {
        const checkboxes = document.querySelectorAll('.company-checkbox');
        const errorMsg = document.getElementById('company-selection-error');

        // Evento do "Selecionar Todas"
        selectAllCheckbox.onclick = function () {
            checkboxes.forEach(cb => cb.checked = this.checked);
            verificarErro();
        };

        // Evento de cada checkbox individual
        checkboxes.forEach(cb => {
            cb.onclick = function () {
                // Se desmarcar um, desmarca o "Todos"
                if (!this.checked) {
                    selectAllCheckbox.checked = false;
                }
                // Se marcar todos manualmente, marca o "Todos"
                else {
                    const allChecked = Array.from(checkboxes).every(c => c.checked);
                    if (allChecked) selectAllCheckbox.checked = true;
                }
                verificarErro();
            };
        });

        function verificarErro() {
            const algumSelecionado = Array.from(checkboxes).some(c => c.checked);
            if (algumSelecionado) {
                errorMsg.classList.add('hidden');
            }
        }
    }
    carregarEmpresas();
});