// Configurações Globais e Dados
let allMatches = [];
let favoriteMatches = JSON.parse(localStorage.getItem('copa2026_favs')) || [];
let activeTab = 'matches';
let activeQuickFilter = 'all';

// Mapeamento de fusos horários dos estádios (IANA time zones)
const VENUE_TIMEZONES = {
    "Mexico City Stadium": "America/Mexico_City",
    "Guadalajara Stadium": "America/Mexico_City",
    "Monterrey Stadium": "America/Monterrey",
    "Toronto Stadium": "America/Toronto",
    "BC Place Vancouver": "America/Vancouver",
    "Seattle Stadium": "America/Los_Angeles",
    "Los Angeles Stadium": "America/Los_Angeles",
    "San Francisco Bay Area Stadium": "America/Los_Angeles",
    "Kansas City Stadium": "America/Chicago",
    "Dallas Stadium": "America/Chicago",
    "Houston Stadium": "America/Chicago",
    "Atlanta Stadium": "America/New_York",
    "Miami Stadium": "America/New_York",
    "Boston Stadium": "America/New_York",
    "Philadelphia Stadium": "America/New_York",
    "New York/New Jersey Stadium": "America/New_York"
};

// Tradução dos nomes dos estádios e cidades para Português
const VENUE_TRANSLATIONS = {
    "Mexico City Stadium": "Estádio Azteca (Cidade do México)",
    "Guadalajara Stadium": "Estádio de Guadalajara (Guadalajara)",
    "Monterrey Stadium": "Estádio de Monterrey (Monterrey)",
    "Toronto Stadium": "Estádio de Toronto (Toronto)",
    "BC Place Vancouver": "BC Place (Vancouver)",
    "Seattle Stadium": "Estádio de Seattle (Seattle)",
    "Los Angeles Stadium": "Estádio de Los Angeles (Inglewood)",
    "San Francisco Bay Area Stadium": "Estádio de San Francisco (Santa Clara)",
    "Kansas City Stadium": "Estádio de Kansas City (Kansas City)",
    "Dallas Stadium": "Estádio de Dallas (Arlington)",
    "Houston Stadium": "Estádio de Houston (Houston)",
    "Atlanta Stadium": "Estádio de Atlanta (Atlanta)",
    "Miami Stadium": "Estádio de Miami (Miami Gardens)",
    "Boston Stadium": "Estádio de Boston (Foxborough)",
    "Philadelphia Stadium": "Estádio de Filadélfia (Filadélfia)",
    "New York/New Jersey Stadium": "Estádio de Nova York/Nova Jersey (East Rutherford)"
};

// Resultados reais/simulados para jogos já disputados (de 11/06 a 15/06 de 2026)
const PAST_SCORES = {
    1: { home: 2, away: 0 }, // México x África do Sul
    2: { home: 2, away: 1 }, // Coreia do Sul x Tchéquia
    3: { home: 1, away: 1 }, // Canadá x Bósnia
    4: { home: 1, away: 0 }, // EUA x Paraguai
    5: { home: 0, away: 2 }, // Haiti x Escócia
    6: { home: 1, away: 2 }, // Austrália x Turquia
    7: { home: 1, away: 1 }, // Brasil x Marrocos
    8: { home: 1, away: 1 }, // Catar x Suíça
    9: { home: 1, away: 2 }, // Costa do Marfim x Equador
    10: { home: 3, away: 0 }, // Alemanha x Curaçao
    11: { home: 2, away: 1 }, // Holanda x Japão
    12: { home: 1, away: 0 }, // Suécia x Tunísia
    13: { home: 0, away: 2 }, // Arábia Saudita x Uruguai
    14: { home: 3, away: 0 }, // Espanha x Cabo Verde
    15: { home: 1, away: 1 }, // Irã x Nova Zelândia
    16: { home: 2, away: 0 }  // Bélgica x Egito
};

// Inicialização do Aplicativo
document.addEventListener('DOMContentLoaded', () => {
    try {
        if (typeof MATCHES_DATA === 'undefined') {
            throw new Error("Dados dos jogos não carregados. Verifique se matches.js está no diretório e importado corretamente.");
        }
        
        allMatches = MATCHES_DATA.map(match => {
            // Inserir placares para jogos já ocorridos
            if (PAST_SCORES[match.id]) {
                match.score = PAST_SCORES[match.id];
            } else {
                match.score = { home: "-", away: "-" };
            }
            
            // Mapear canais de transmissão
            match.broadcasters = getBroadcastersForMatch(match);
            return match;
        });
        
        updateDashboardStats();
        renderMatches();
        renderGroups();
        renderBracket();
    } catch (err) {
        console.error("Erro ao inicializar o aplicativo:", err);
        document.getElementById('matches-container').innerHTML = `
            <div class="no-results">
                <h3 class="no-results-title">Erro ao carregar dados</h3>
                <p class="no-results-desc">${err.message}</p>
            </div>
        `;
    }
});

// Switch de Abas (Tabs)
window.switchTab = function(tabName) {
    activeTab = tabName;
    
    // Atualizar classe do botão ativo
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.getElementById(`tab-${tabName}-btn`).classList.add('active');
    
    // Ocultar todas as views e exibir a correspondente
    document.getElementById('matches-view').style.display = (tabName === 'matches' || tabName === 'favs') ? 'block' : 'none';
    document.getElementById('groups-view').style.display = (tabName === 'groups') ? 'block' : 'none';
    document.getElementById('bracket-view').style.display = (tabName === 'bracket') ? 'block' : 'none';
    
    // Se for favoritos, filtrar por favoritos
    if (tabName === 'favs') {
        document.getElementById('matches-list-title').textContent = "Meus Favoritos";
    } else if (tabName === 'matches') {
        document.getElementById('matches-list-title').textContent = "Lista de Partidas";
    }
    
    applyFilters();
};

// Filtro Rápido (Chips)
window.setQuickFilter = function(filterName) {
    activeQuickFilter = filterName;
    
    // Atualizar chip ativo
    document.querySelectorAll('.filter-chip').forEach(chip => chip.classList.remove('active'));
    if (filterName === 'all') document.getElementById('chip-all').classList.add('active');
    if (filterName === 'brazil') document.getElementById('chip-brazil').classList.add('active');
    if (filterName === 'today') document.getElementById('chip-today').classList.add('active');
    if (filterName === 'live') document.getElementById('chip-live').classList.add('active');
    
    applyFilters();
};

// Distribuição inteligente de canais de transmissão do Brasil
function getBroadcastersForMatch(match) {
    const channels = [{ name: 'CazéTV', class: 'caze' }];
    const isBrazil = (match.home === 'Brazil' || match.away === 'Brazil');
    const isFinalPhase = ['sf', '3rd', 'final'].includes(match.stage);
    const isOpening = (match.id === 1);
    
    // SBT exibe 32 jogos (Brasil, abertura, semifinais, final e principais seleções na fase de grupos)
    const isSBTMatch = isBrazil || isOpening || isFinalPhase || 
        (match.stage === 'group' && [4, 10, 11, 14, 17, 19, 22, 28, 32, 33, 35, 38, 41, 43, 45, 51, 53, 56, 57, 59, 61, 66, 70, 71].includes(match.id)) ||
        (match.stage === 'r32' && [73, 77, 80, 84, 86, 88].includes(match.id)) ||
        (match.stage === 'r16' && [89, 91, 93, 95].includes(match.id)) ||
        (match.stage === 'qf' && [97, 98, 99].includes(match.id));
        
    // Globo/SporTV exibe 55 jogos (Brasil, abertura, todas as fases finais, todos de R16 e QF, principais do R32 e do grupo)
    const isGloboMatch = isBrazil || isOpening || isFinalPhase || 
        ['qf', 'r16'].includes(match.stage) ||
        (match.stage === 'group' && [2, 3, 4, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19, 20, 22, 23, 24, 28, 32, 33, 35, 38, 39, 41, 43, 45, 47, 51, 53, 56, 57, 59, 61, 66, 70, 71].includes(match.id)) ||
        (match.stage === 'r32' && [73, 74, 76, 77, 78, 80, 81, 83, 84, 86, 87, 88].includes(match.id));

    if (isGloboMatch) {
        channels.push({ name: 'TV Globo', class: 'globo' });
        channels.push({ name: 'SporTV', class: 'sportv' });
    }
    if (isSBTMatch) {
        channels.push({ name: 'SBT', class: 'sbt' });
    }
    return channels;
}

// Atualização de Estatísticas do Header/Dashboard
function updateDashboardStats() {
    document.getElementById('stat-total-matches').textContent = allMatches.length;
    
    const brazilGamesCount = allMatches.filter(m => m.home === 'Brazil' || m.away === 'Brazil').length;
    document.getElementById('stat-brazil-matches').textContent = brazilGamesCount;
}

// Filtro e Busca de Jogos
window.applyFilters = function() {
    const searchQuery = document.getElementById('search-box').value.toLowerCase().trim();
    const selectedStage = document.getElementById('filter-stage').value;
    const selectedGroup = document.getElementById('filter-group').value;
    const selectedChannel = document.getElementById('filter-channel').value;
    
    const filtered = allMatches.filter(match => {
        // Filtro por Aba Favoritos
        if (activeTab === 'favs' && !favoriteMatches.includes(match.id)) {
            return false;
        }
        
        // Filtro por Fases
        if (selectedStage !== 'all' && match.stage !== selectedStage) {
            return false;
        }
        
        // Filtro por Grupo
        if (selectedGroup !== 'all' && match.group !== selectedGroup) {
            return false;
        }
        
        // Filtro por Canal de TV
        if (selectedChannel !== 'all') {
            const hasChannel = match.broadcasters.some(c => c.class === selectedChannel);
            if (!hasChannel) return false;
        }
        
        // Filtro Rápido (Chips)
        if (activeQuickFilter === 'brazil') {
            if (match.home !== 'Brazil' && match.away !== 'Brazil') return false;
        } else if (activeQuickFilter === 'today') {
            // Filtra os jogos com base na data de hoje de forma dinâmica
            const matchDate = new Date(match.kickoff);
            const brasiliaDate = getBrasiliaDateString(matchDate);
            const todayBrasilia = getBrasiliaDateString(new Date());
            if (brasiliaDate !== todayBrasilia) return false;
        } else if (activeQuickFilter === 'live') {
            if (match.stage === 'group') return false;
        }
        
        // Busca textual (Seleção, Grupo, Cidade, Estádio)
        if (searchQuery !== '') {
            const homeName = (match.home || '').toLowerCase();
            const awayName = (match.away || '').toLowerCase();
            const venueName = (match.venue || '').toLowerCase();
            const venuePt = (VENUE_TRANSLATIONS[match.venue] || '').toLowerCase();
            
            const matchSearch = homeName.includes(searchQuery) || 
                                awayName.includes(searchQuery) || 
                                venueName.includes(searchQuery) ||
                                venuePt.includes(searchQuery);
            if (!matchSearch) return false;
        }
        
        return true;
    });
    
    // Atualizar contagem
    document.getElementById('matches-count-txt').textContent = `Exibindo ${filtered.length} de 104 jogos`;
    
    // Renderizar lista filtrada
    renderMatchesList(filtered);
};

// Traduz nome do país
function translateTeam(teamName) {
    const translations = {
        "Mexico": "México",
        "South Africa": "África do Sul",
        "South Korea": "Coreia do Sul",
        "Czechia": "Tchéquia",
        "Canada": "Canadá",
        "Bosnia & Herzegovina": "Bósnia & Herzegovina",
        "United States": "Estados Unidos",
        "Paraguay": "Paraguai",
        "Haiti": "Haiti",
        "Scotland": "Escócia",
        "Australia": "Austrália",
        "Türkiye": "Turquia",
        "Brazil": "Brasil",
        "Morocco": "Marrocos",
        "Qatar": "Catar",
        "Switzerland": "Suíça",
        "Côte d’Ivoire": "Costa do Marfim",
        "Ecuador": "Equador",
        "Germany": "Alemanha",
        "Curaçao": "Curaçao",
        "Netherlands": "Holanda",
        "Japan": "Japão",
        "Sweden": "Suécia",
        "Tunisia": "Tunísia",
        "Saudi Arabia": "Arábia Saudita",
        "Uruguay": "Uruguai",
        "Spain": "Espanha",
        "Cape Verde": "Cabo Verde",
        "Iran": "Irã",
        "New Zealand": "Nova Zelândia",
        "Belgium": "Bélgica",
        "Egypt": "Egito",
        "France": "França",
        "Senegal": "Senegal",
        "Iraq": "Iraque",
        "Norway": "Noruega",
        "Argentina": "Argentina",
        "Algeria": "Argélia",
        "Austria": "Áustria",
        "Jordan": "Jordânia",
        "Ghana": "Gana",
        "Panama": "Panamá",
        "England": "Inglaterra",
        "Croatia": "Croácia",
        "Portugal": "Portugal",
        "Congo - Kinshasa": "RD Congo",
        "Uzbekistan": "Uzbequistão",
        "Colombia": "Colômbia"
    };
    return translations[teamName] || teamName;
}

// Traduz Fase
function translateStage(stage, stageName) {
    if (stage === 'group') return stageName.replace('Group', 'Grupo');
    if (stage === 'r32') return '32-avos';
    if (stage === 'r16') return 'Oitavas de Final';
    if (stage === 'qf') return 'Quartas de Final';
    if (stage === 'sf') return 'Semifinal';
    if (stage === '3rd') return 'Disputa de 3º Lugar';
    if (stage === 'final') return 'Grande Final';
    return stageName || stage;
}

// Auxiliar de formatação de data para string pura (DD/MM/AAAA)
function getBrasiliaDateString(date) {
    return new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    }).format(date);
}

// Renderização dos cards de jogos
function renderMatchesList(matches) {
    const container = document.getElementById('matches-container');
    
    if (matches.length === 0) {
        container.innerHTML = `
            <div class="no-results">
                <h3 class="no-results-title">Nenhum jogo encontrado</h3>
                <p class="no-results-desc">Tente alterar os filtros ou pesquisar por outra seleção.</p>
                <button class="clear-filters-btn" onclick="clearFilters()">Limpar Filtros</button>
            </div>
        `;
        return;
    }
    
    container.innerHTML = matches.map(match => {
        const isFav = favoriteMatches.includes(match.id);
        const isBrazil = (match.home === 'Brazil' || match.away === 'Brazil');
        
        // Conversão de Data e Hora
        const matchDate = new Date(match.kickoff);
        
        // Horário de Brasília
        const formattedBrasilia = new Intl.DateTimeFormat('pt-BR', {
            timeZone: 'America/Sao_Paulo',
            day: '2-digit',
            month: 'long',
            weekday: 'long',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
        }).format(matchDate);

        // Capitaliza a primeira letra do dia da semana
        const bTimeStr = formattedBrasilia.charAt(0).toUpperCase() + formattedBrasilia.slice(1);
        
        // Horário Local do Estádio
        const localTimezone = VENUE_TIMEZONES[match.venue] || 'UTC';
        const formattedLocal = new Intl.DateTimeFormat('pt-BR', {
            timeZone: localTimezone,
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
            timeZoneName: 'short'
        }).format(matchDate);
        
        // Estádio e Cidade traduzidos
        const stadiumTranslated = VENUE_TRANSLATIONS[match.venue] || match.venue;
        
        // Criar Badges dos Canais
        const badgesHtml = match.broadcasters.map(ch => 
            `<span class="channel-badge ${ch.class}">${ch.name}</span>`
        ).join('');
        
        // Estilo especial do mata-mata
        const stageClass = ['sf', '3rd', 'final'].includes(match.stage) ? 'stage-final' : (match.stage !== 'group' ? 'stage-knockout' : '');

        return `
            <article class="match-card ${isBrazil ? 'brazil-match' : ''}">
                <!-- Top Card Info -->
                <div class="match-header">
                    <span class="match-stage ${stageClass}">${translateStage(match.stage, match.stage_name)}</span>
                    <div class="match-meta-right">
                        <span class="match-number">Jogo ${match.id}</span>
                        <button class="fav-btn ${isFav ? 'active' : ''}" onclick="toggleFavorite(${match.id})" aria-label="Favoritar jogo">
                            <svg width="20" height="20" fill="${isFav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
                        </button>
                    </div>
                </div>
                
                <!-- Teams Grid -->
                <div class="match-teams">
                    <div class="team-row">
                        <div class="team-info">
                            <span class="team-flag" role="img" aria-label="${match.home}">${match.home_flag}</span>
                            <span class="team-name ${match.home === 'TBD' ? 'tbd' : ''}">${translateTeam(match.home)}</span>
                        </div>
                        <span class="team-score">${match.score.home}</span>
                    </div>
                    <div class="team-row">
                        <div class="team-info">
                            <span class="team-flag" role="img" aria-label="${match.away}">${match.away_flag}</span>
                            <span class="team-name ${match.away === 'TBD' ? 'tbd' : ''}">${translateTeam(match.away)}</span>
                        </div>
                        <span class="team-score">${match.score.away}</span>
                    </div>
                </div>
                
                <!-- Times & Timezones -->
                <div class="match-time-details">
                    <div class="time-box">
                        <span class="time-label">🇧🇷 Horário de Brasília</span>
                        <span class="time-val brasilia">${bTimeStr}</span>
                    </div>
                    <div class="time-box">
                        <span class="time-label">📍 Horário Local</span>
                        <span class="time-val">${formattedLocal}</span>
                    </div>
                </div>
                
                <!-- Stadium & Venue -->
                <div class="match-venue">
                    <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5z"/></svg>
                    <span class="match-venue-name" title="${stadiumTranslated}">${stadiumTranslated}</span>
                </div>
                
                <!-- Channels TV -->
                <div class="match-broadcasters">
                    <span class="broadcaster-title">Onde assistir no BR:</span>
                    <div class="broadcaster-badges">
                        ${badgesHtml}
                    </div>
                </div>
            </article>
        `;
    }).join('');
}

// Invólucro de render padrão
function renderMatches() {
    applyFilters();
}

// Favoritar jogo
window.toggleFavorite = function(matchId) {
    const idx = favoriteMatches.indexOf(matchId);
    if (idx > -1) {
        favoriteMatches.splice(idx, 1);
    } else {
        favoriteMatches.push(matchId);
    }
    
    localStorage.setItem('copa2026_favs', JSON.stringify(favoriteMatches));
    
    // Atualizar interface atual de forma fluida
    applyFilters();
};

// Limpar todos os filtros
window.clearFilters = function() {
    document.getElementById('search-box').value = '';
    document.getElementById('filter-stage').value = 'all';
    document.getElementById('filter-group').value = 'all';
    document.getElementById('filter-channel').value = 'all';
    setQuickFilter('all');
};

// Renderização dos Grupos e Cálculo Dinâmico de Pontos
function renderGroups() {
    const container = document.getElementById('groups-container');
    const groupMatches = allMatches.filter(m => m.stage === 'group');
    
    // Inicializar estruturas dos grupos
    const groups = {};
    const groupLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
    
    groupLetters.forEach(letter => {
        groups[letter] = {};
    });
    
    // Mapear times e inicializar estatísticas
    groupMatches.forEach(m => {
        const g = m.group;
        if (m.home !== 'TBD' && !groups[g][m.home]) {
            groups[g][m.home] = { name: m.home, flag: m.home_flag, code: m.home_code, p: 0, j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, sg: 0 };
        }
        if (m.away !== 'TBD' && !groups[g][m.away]) {
            groups[g][m.away] = { name: m.away, flag: m.away_flag, code: m.away_code, p: 0, j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, sg: 0 };
        }
    });

    // Calcular classificação com base nos placares definidos
    groupMatches.forEach(m => {
        const g = m.group;
        const homeScore = m.score.home;
        const awayScore = m.score.away;
        
        // Apenas processa se o placar já aconteceu (diferente de "-")
        if (homeScore !== '-' && awayScore !== '-' && groups[g][m.home] && groups[g][m.away]) {
            const h = groups[g][m.home];
            const a = groups[g][m.away];
            
            h.j += 1;
            a.j += 1;
            h.gp += parseInt(homeScore);
            a.gp += parseInt(awayScore);
            h.gc += parseInt(awayScore);
            a.gc += parseInt(homeScore);
            
            if (parseInt(homeScore) > parseInt(awayScore)) {
                h.v += 1;
                h.p += 3;
                a.d += 1;
            } else if (parseInt(homeScore) < parseInt(awayScore)) {
                a.v += 1;
                a.p += 3;
                h.d += 1;
            } else {
                h.e += 1;
                h.p += 1;
                a.e += 1;
                a.p += 1;
            }
            h.sg = h.gp - h.gc;
            a.sg = a.gp - a.gc;
        }
    });

    // Renderizar HTML dos grupos
    container.innerHTML = groupLetters.map(letter => {
        const teamsArray = Object.values(groups[letter]);
        
        // Ordenação das tabelas de classificação (Pontos -> Saldo Gols -> Gols Pró)
        teamsArray.sort((x, y) => {
            if (y.p !== x.p) return y.p - x.p;
            if (y.sg !== x.sg) return y.sg - x.sg;
            return y.gp - x.gp;
        });

        const rowsHtml = teamsArray.map((t, idx) => `
            <tr>
                <td>${idx + 1}</td>
                <td>
                    <div class="group-team-name">
                        <span class="bracket-node-flag">${t.flag}</span>
                        <span>${translateTeam(t.name)}</span>
                    </div>
                </td>
                <td style="font-weight: 700;">${t.p}</td>
                <td>${t.j}</td>
                <td>${t.v}</td>
                <td>${t.sg >= 0 ? '+' + t.sg : t.sg}</td>
            </tr>
        `).join('');

        return `
            <div class="group-card">
                <div class="group-title">Grupo ${letter}</div>
                <table class="group-table">
                    <thead>
                        <tr>
                            <th style="width: 25px;">#</th>
                            <th>Seleção</th>
                            <th style="width: 30px;">P</th>
                            <th style="width: 30px;">J</th>
                            <th style="width: 30px;">V</th>
                            <th style="width: 30px;">SG</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml || '<tr><td colspan="6" style="text-align: center; color: var(--text-secondary);">A definir seleções</td></tr>'}
                    </tbody>
                </table>
            </div>
        `;
    }).join('');
}

// Renderização do Chaveamento de Mata-Mata (Bracket)
function renderBracket() {
    const container = document.getElementById('bracket-wrapper');
    if (!container) return;

    // Chaveamento estático para fases finais com id do jogo para carregar placares
    const phases = [
        {
            title: "32-avos de Final",
            matches: [73, 74, 75, 76, 77, 78, 79, 80] // Apenas os 8 principais nós
        },
        {
            title: "Oitavas de Final",
            matches: [89, 90, 91, 92] // 4 principais nós
        },
        {
            title: "Quartas de Final",
            matches: [97, 98] // 2 principais
        },
        {
            title: "Semifinais",
            matches: [101, 102]
        },
        {
            title: "Final",
            matches: [104]
        }
    ];

    container.innerHTML = phases.map(phase => {
        const matchesHtml = phase.matches.map(mid => {
            const m = allMatches.find(x => x.id === mid);
            if (!m) return '';

            return `
                <div class="bracket-match-node">
                    <div class="bracket-node-header">
                        <span>Jogo ${m.id}</span>
                        <span style="color: var(--gold);">${translateStage(m.stage, m.stage_name)}</span>
                    </div>
                    <div class="bracket-node-teams">
                        <div class="bracket-node-team-row">
                            <div class="bracket-node-team-info">
                                <span class="bracket-node-flag">${m.home_flag || '🏳'}</span>
                                <span class="${m.home === 'TBD' ? 'tbd' : ''}">${translateTeam(m.home)}</span>
                            </div>
                            <span class="bracket-node-score">${m.score.home}</span>
                        </div>
                        <div class="bracket-node-team-row">
                            <div class="bracket-node-team-info">
                                <span class="bracket-node-flag">${m.away_flag || '🏳'}</span>
                                <span class="${m.away === 'TBD' ? 'tbd' : ''}">${translateTeam(m.away)}</span>
                            </div>
                            <span class="bracket-node-score">${m.score.away}</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        return `
            <div class="bracket-column">
                <div class="bracket-column-title">${phase.title}</div>
                ${matchesHtml}
            </div>
        `;
    }).join('');
}
