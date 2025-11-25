import { ApiService } from '/static/script/apiService.js';

document.addEventListener('DOMContentLoaded', () => {

    // --- 1. RECUPERAÇÃO DE DADOS DO USUÁRIO ---
    const userId = localStorage.getItem('userId');
    const storedUser = localStorage.getItem('userName');
    const userGroup = localStorage.getItem('userGroup');

    const companyDisplayName = document.getElementById('company-display-name');
    const companyListContainer = document.getElementById('company-list-container');
    const companyToggle = document.getElementById('company-switcher-toggle');
    const companyMenu = document.getElementById('company-switcher-menu');
    
    const userDisplay = document.getElementById('user-display-name');
    if (userDisplay) {
        userDisplay.textContent = storedUser || 'Visitante';
    }

    let allCompanies = [];
    let currentCompanyId = null;


    // --- 2. CONTROLE DE PERMISSÕES (VISIBILIDADE DO MENU) ---
    const navUser = document.getElementById('navUser');
    const navLanc = document.getElementById('navLanc');
    const navLancAdm = document.getElementById('navLancAdm');
    const navRelat = document.getElementById('navRelat');
    const navRelatAdm = document.getElementById('navRelatAdm');

    // console.log('Grupo do usuário:', userGroup); // Debug

    if (userGroup !== 'admin') {
        if (navUser) navUser.style.display = 'none';
        if (navLancAdm) navLancAdm.style.display = 'none';
        if (navRelatAdm) navRelatAdm.style.display = 'none';
    } else {
        if (navLanc) navLanc.style.display = 'none';
        if (navRelat) navRelat.style.display = 'none';
    }


    // --- 3. LÓGICA DO MENU LATERAL (SIDEBAR) ---
    const sidebar = document.getElementById('sidebar-menu');
    const openBtn = document.getElementById('hamburger-btn');
    const closeBtn = document.getElementById('sidebar-close-btn');

    // 3.1 Abrir Menu
    if (sidebar && openBtn) {
        openBtn.addEventListener('click', (e) => {
            e.stopPropagation(); // Impede conflito imediato
            sidebar.classList.add('is-open');
        });
    }

    // 3.2 Fechar Menu (Botão X)
    if (sidebar && closeBtn) {
        closeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            sidebar.classList.remove('is-open');
        });
    }

    // 3.3 Fechar ao clicar fora (UX)
    document.addEventListener('click', (e) => {
        if (sidebar && sidebar.classList.contains('is-open')) {
            // Se o clique NÃO foi na sidebar E NÃO foi no botão de abrir
            if (!sidebar.contains(e.target) && !openBtn.contains(e.target)) {
                sidebar.classList.remove('is-open');
            }
        }
    });


    // --- 4. MENU DE USUÁRIO (DROPDOWN) ---
    const userMenuBtn = document.getElementById('user-menu-btn');
    const userDropdown = document.getElementById('user-dropdown');
    const userChevron = document.getElementById('user-chevron');

    if (userMenuBtn && userDropdown) {
        userMenuBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const isHidden = userDropdown.classList.contains('hidden');

            if (isHidden) {
                userDropdown.classList.remove('hidden');
                if(userChevron) userChevron.style.transform = 'rotate(180deg)';
            } else {
                userDropdown.classList.add('hidden');
                if(userChevron) userChevron.style.transform = 'rotate(0deg)';
            }
        });
    }

    // --- 5. MENU DE EMPRESA (DROPDOWN) ---
    if (companyToggle && companyMenu) {
        companyToggle.addEventListener('click', function (event) {
            event.stopPropagation();
            companyMenu.classList.toggle('hidden');
        });
    }

    // Fechar Dropdowns ao clicar fora (Lógica Global)
    window.addEventListener('click', function (event) {
        // Fecha Dropdown Usuário
        if (userMenuBtn && userDropdown && !userMenuBtn.contains(event.target) && !userDropdown.contains(event.target)) {
            userDropdown.classList.add('hidden');
            if (userChevron) userChevron.style.transform = 'rotate(0deg)';
        }

        // Fecha Dropdown Empresa
        if (companyToggle && companyMenu && !companyToggle.contains(event.target) && !companyMenu.contains(event.target)) {
            companyMenu.classList.add('hidden');
        }
    });


    // --- 6. LOGOUT ---
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            localStorage.clear();
            window.location.href = '/login';
        });
    }


    // --- 7. FUNÇÕES DE CARREGAMENTO DE EMPRESAS ---
    async function loadUserCompanies() {
        try {
            const endpoint = "getByAssociateUser";
            const itemData = { id: userId };
            const apiService = new ApiService('https://megaware.incubadora.shop/incubadora/enterprise');
            const response = await apiService.generic(endpoint, itemData);
            const data = await response.data;
            allCompanies = data || [];

            const savedCompanyId = localStorage.getItem('enterpriseId');
            
            // Tenta restaurar a empresa salva, senão pega a primeira
            if (savedCompanyId && allCompanies.some(c => c.Id == savedCompanyId)) {
                currentCompanyId = savedCompanyId;
            } else if (allCompanies.length > 0) {
                const firstCompany = allCompanies[0];
                currentCompanyId = firstCompany.Id;
                localStorage.setItem('enterpriseId', currentCompanyId);
            }

        } catch (error) {
            console.error('Erro ao carregar empresas:', error);
            if(companyDisplayName) companyDisplayName.textContent = 'Erro ao carregar';
            if(companyListContainer) companyListContainer.innerHTML = '<span class="block px-4 py-2 text-sm text-red-500">Erro ao carregar empresas.</span>';
        } finally {
            renderCompanyList();
            updateActiveCompanyDisplay();

            if (currentCompanyId) {
                refreshDashboardData(currentCompanyId);
            }
        }
    }

    function renderCompanyList() {
        if(!companyListContainer) return;
        companyListContainer.innerHTML = '';

        if (allCompanies.length === 0) {
            companyListContainer.innerHTML = '<span class="block px-4 py-2 text-sm text-gray-500">Nenhuma empresa encontrada.</span>';
            return;
        }

        allCompanies.forEach(company => {
            const isActive = (company.Id == currentCompanyId);
            const link = document.createElement('a');
            link.href = '#';
            link.className = 'flex items-center justify-between px-4 py-2 text-sm text-gray-700 hover:bg-gray-100';
            link.setAttribute('role', 'menuitem');
            link.setAttribute('data-company-id', company.Id);

            const nameSpan = document.createElement('span');
            nameSpan.textContent = company.TradeName;
            link.appendChild(nameSpan);

            if (isActive) {
                link.classList.add('font-medium');
                const checkmarkSVG = `
                  <svg class="h-5 w-5 text-green-500" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                    <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
                  </svg>`;
                link.insertAdjacentHTML('beforeend', checkmarkSVG);
            }
            companyListContainer.appendChild(link);
        });
    }

    function updateActiveCompanyDisplay() {
        if(!companyDisplayName) return;
        
        const activeCompany = allCompanies.find(c => c.Id == currentCompanyId);
        if (activeCompany) {
            companyDisplayName.textContent = activeCompany.TradeName;
            localStorage.setItem('enterpriseTradeName', activeCompany.TradeName);
        } else {
            companyDisplayName.textContent = "Nenhuma empresa";
        }
    }

    function refreshDashboardData(companyId) {
        // Lógica de atualização do dashboard aqui
        // console.log(`Atualizando para empresa ${companyId}`);
    }

    // Evento de seleção de empresa
    if(companyListContainer) {
        companyListContainer.addEventListener('click', (event) => {
            event.preventDefault();
            const link = event.target.closest('[data-company-id]');
            if (!link) return;

            const newCompanyId = link.dataset.companyId;
            if (newCompanyId == currentCompanyId) {
                if(companyMenu) companyMenu.classList.add('hidden');
                return;
            }

            currentCompanyId = newCompanyId;
            localStorage.setItem('enterpriseId', currentCompanyId);
            updateActiveCompanyDisplay();
            renderCompanyList();
            if(companyMenu) companyMenu.classList.add('hidden');
            
            refreshDashboardData(currentCompanyId);
        });
    }

    // Iniciar carregamento
    loadUserCompanies();
});