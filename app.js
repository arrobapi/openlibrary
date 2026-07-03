// Configuración de la API
const API_BASE = 'https://openlibrary.org';
const COVERS_BASE = 'https://covers.openlibrary.org/b';

// Estado de la aplicación
const state = {
    currentSearch: '',
    currentFilter: 'title',
    currentPage: 1,
    totalPages: 1,
    totalResults: 0,
    booksPerPage: 20,
    currentCategory: 'fiction',
    isLoading: false
};

// Elementos del DOM
const elements = {
    themeToggle: document.getElementById('theme-toggle'),
    searchInput: document.getElementById('search-input'),
    searchBtn: document.getElementById('search-btn'),
    filterBtns: document.querySelectorAll('.filter-btn'),
    categoryTabs: document.querySelectorAll('.category-tab'),
    loading: document.getElementById('loading'),
    searchResults: document.getElementById('search-results'),
    resultsGrid: document.getElementById('results-grid'),
    resultsCount: document.getElementById('results-count'),
    pagination: document.getElementById('pagination'),
    prevPage: document.getElementById('prev-page'),
    nextPage: document.getElementById('next-page'),
    pageInfo: document.getElementById('page-info'),
    popularSection: document.getElementById('popular-section'),
    popularGrid: document.getElementById('popular-grid'),
    modal: document.getElementById('book-modal'),
    modalOverlay: document.querySelector('.modal-overlay'),
    modalClose: document.getElementById('modal-close'),
    modalBody: document.getElementById('modal-body'),
    notification: document.getElementById('notification'),
    notificationText: document.getElementById('notification-text')
};

// Inicialización
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    loadPopularBooks();
    setupEventListeners();
});

// Configuración del tema
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
}

// Event Listeners
function setupEventListeners() {
    // Tema
    elements.themeToggle.addEventListener('click', toggleTheme);

    // Búsqueda
    elements.searchBtn.addEventListener('click', performSearch);
    elements.searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') performSearch();
    });

    // Filtros de búsqueda
    elements.filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            elements.filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.currentFilter = btn.dataset.filter;
            if (state.currentSearch) performSearch();
        });
    });

    // Categorías populares
    elements.categoryTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            elements.categoryTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            state.currentCategory = tab.dataset.category;
            loadPopularBooks();
        });
    });

    // Paginación
    elements.prevPage.addEventListener('click', () => {
        if (state.currentPage > 1) {
            state.currentPage--;
            performSearch();
        }
    });

    elements.nextPage.addEventListener('click', () => {
        if (state.currentPage < state.totalPages) {
            state.currentPage++;
            performSearch();
        }
    });

    // Modal
    elements.modalClose.addEventListener('click', closeModal);
    elements.modalOverlay.addEventListener('click', closeModal);
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeModal();
    });
}

// Búsqueda de libros
async function performSearch() {
    const query = elements.searchInput.value.trim();
    if (!query) {
        showNotification('Por favor, introduce un término de búsqueda');
        return;
    }

    state.currentSearch = query;
    state.currentPage = 1;
    await searchBooks();
}

async function searchBooks() {
    if (state.isLoading) return;

    showLoading(true);
    hideResults();

    try {
        const filterParam = getFilterParam();
        const url = `${API_BASE}/search.json?${filterParam}=${encodeURIComponent(state.currentSearch)}&page=${state.currentPage}&limit=${state.booksPerPage}&fields=key,title,author_name,first_publish_year,cover_i,isbn,number_of_pages_median,edition_count`;

        const response = await fetch(url);
        if (!response.ok) throw new Error('Error en la búsqueda');

        const data = await response.json();
        state.totalResults = data.numFound;
        state.totalPages = Math.ceil(data.totalResults / state.booksPerPage);

        displaySearchResults(data.docs);
        updatePagination();
        showResults();
    } catch (error) {
        console.error('Error:', error);
        showNotification('Error al buscar libros. Inténtalo de nuevo.');
    } finally {
        showLoading(false);
    }
}

function getFilterParam() {
    switch (state.currentFilter) {
        case 'author': return 'author';
        case 'isbn': return 'isbn';
        default: return 'title';
    }
}

// Mostrar resultados de búsqueda
function displaySearchResults(books) {
    if (!books || books.length === 0) {
        elements.resultsGrid.innerHTML = `
            <div class="no-results" style="grid-column: 1 / -1; text-align: center; padding: 40px;">
                <p style="color: var(--text-secondary); font-size: 1.1rem;">No se encontraron libros para tu búsqueda</p>
            </div>
        `;
        elements.resultsCount.textContent = '0 resultados';
        return;
    }

    elements.resultsCount.textContent = `${state.totalResults} resultados`;
    elements.resultsGrid.innerHTML = books.map(book => createBookCard(book)).join('');

    // Añadir event listeners a las tarjetas
    document.querySelectorAll('.book-card').forEach(card => {
        card.addEventListener('click', () => openBookDetails(card.dataset.key));
    });
}

// Crear tarjeta de libro
function createBookCard(book) {
    const coverUrl = book.cover_i 
        ? `${COVERS_BASE}/id/${book.cover_i}-M.jpg` 
        : null;
    
    const title = book.title || 'Título desconocido';
    const author = book.author_name ? book.author_name[0] : 'Autor desconocido';
    const year = book.first_publish_year ? `Publicado en ${book.first_publish_year}` : '';

    return `
        <article class="book-card" data-key="${book.key}">
            <div class="book-cover-wrapper">
                ${coverUrl 
                    ? `<img class="book-cover" src="${coverUrl}" alt="${title}" loading="lazy" onerror="this.parentElement.innerHTML = createPlaceholder('${escapeHtml(title)}')">`
                    : createPlaceholder(title)
                }
            </div>
            <div class="book-info">
                <h3 class="book-title">${escapeHtml(title)}</h3>
                <p class="book-author">${escapeHtml(author)}</p>
                ${year ? `<p class="book-year">${year}</p>` : ''}
            </div>
        </article>
    `;
}

function createPlaceholder(title) {
    return `
        <div class="book-cover-placeholder">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
            </svg>
            <span>${escapeHtml(title.substring(0, 30))}${title.length > 30 ? '...' : ''}</span>
        </div>
    `;
}

// Actualizar paginación
function updatePagination() {
    if (state.totalPages <= 1) {
        elements.pagination.classList.add('hidden');
        return;
    }

    elements.pagination.classList.remove('hidden');
    elements.pageInfo.textContent = `Página ${state.currentPage} de ${state.totalPages}`;
    elements.prevPage.disabled = state.currentPage === 1;
    elements.nextPage.disabled = state.currentPage === state.totalPages;
}

// Cargar libros populares
async function loadPopularBooks() {
    showLoading(true);

    try {
        const subjects = {
            fiction: 'fiction',
            science: 'science',
            history: 'history',
            philosophy: 'philosophy',
            computers: 'computer_science'
        };

        const subject = subjects[state.currentCategory] || 'fiction';
        const url = `${API_BASE}/subjects/${subject}.json?limit=20`;

        const response = await fetch(url);
        if (!response.ok) throw new Error('Error cargando libros populares');

        const data = await response.json();
        displayPopularBooks(data.works || []);
    } catch (error) {
        console.error('Error:', error);
        elements.popularGrid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 40px;">
                <p style="color: var(--text-secondary);">Error cargando libros populares</p>
            </div>
        `;
    } finally {
        showLoading(false);
    }
}

// Mostrar libros populares
function displayPopularBooks(books) {
    if (!books || books.length === 0) {
        elements.popularGrid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 40px;">
                <p style="color: var(--text-secondary);">No hay libros disponibles en esta categoría</p>
            </div>
        `;
        return;
    }

    elements.popularGrid.innerHTML = books.map(book => {
        const coverUrl = book.cover_id 
            ? `${COVERS_BASE}/id/${book.cover_id}-M.jpg` 
            : null;
        
        const title = book.title || 'Título desconocido';
        const author = book.authors ? book.authors[0].name : 'Autor desconocido';

        return `
            <article class="book-card" data-key="${book.key}">
                <div class="book-cover-wrapper">
                    ${coverUrl 
                        ? `<img class="book-cover" src="${coverUrl}" alt="${title}" loading="lazy" onerror="this.parentElement.innerHTML = createPlaceholder('${escapeHtml(title)}')">`
                        : createPlaceholder(title)
                    }
                </div>
                <div class="book-info">
                    <h3 class="book-title">${escapeHtml(title)}</h3>
                    <p class="book-author">${escapeHtml(author)}</p>
                </div>
            </article>
        `;
    }).join('');

    // Añadir event listeners a las tarjetas
    document.querySelectorAll('.book-card').forEach(card => {
        card.addEventListener('click', () => openBookDetails(card.dataset.key));
    });
}

// Abrir detalles del libro
async function openBookDetails(bookKey) {
    if (!bookKey) return;

    showLoading(true);

    try {
        const url = `${API_BASE}${bookKey}.json`;
        const response = await fetch(url);
        
        if (!response.ok) {
            // Si falla, intentar con works
            const worksKey = bookKey.replace('/books/', '/works/');
            const worksResponse = await fetch(`${API_BASE}${worksKey}.json`);
            if (!worksResponse.ok) throw new Error('Error cargando detalles');
            const data = await worksResponse.json();
            displayBookModal(data, bookKey);
        } else {
            const data = await response.json();
            displayBookModal(data, bookKey);
        }
    } catch (error) {
        console.error('Error:', error);
        showNotification('Error al cargar los detalles del libro');
    } finally {
        showLoading(false);
    }
}

// Mostrar modal con detalles
function displayBookModal(book, bookKey) {
    const title = book.title || 'Título desconocido';
    const description = typeof book.description === 'string' 
        ? book.description 
        : book.description?.value || 'Sin descripción disponible';
    
    const authors = book.authors 
        ? book.authors.map(a => a.name || a.author?.key).join(', ')
        : 'Autor desconocido';

    const coverId = book.covers ? book.covers[0] : null;
    const coverUrl = coverId ? `${COVERS_BASE}/id/${coverId}-L.jpg` : null;

    const subjects = book.subjects ? book.subjects.slice(0, 10) : [];
    const firstPublish = book.first_publish_date || '';
    const pages = book.number_of_pages || '';
    const isbn = book.isbn_10 ? book.isbn_10[0] : (book.isbn_13 ? book.isbn_13[0] : '');

    elements.modalBody.innerHTML = `
        <div class="modal-book-header">
            <div class="modal-cover">
                ${coverUrl 
                    ? `<img src="${coverUrl}" alt="${title}" onerror="this.parentElement.innerHTML = createModalPlaceholder()">`
                    : createModalPlaceholder()
                }
            </div>
            <div class="modal-book-info">
                <h2 class="modal-title">${escapeHtml(title)}</h2>
                <p class="modal-author">${escapeHtml(authors)}</p>
                <div class="modal-meta">
                    ${firstPublish ? `<span class="meta-tag">📅 ${firstPublish}</span>` : ''}
                    ${pages ? `<span class="meta-tag">📄 ${pages} páginas</span>` : ''}
                    ${isbn ? `<span class="meta-tag">📚 ISBN: ${isbn}</span>` : ''}
                </div>
                <div class="modal-description">
                    <h3>Descripción</h3>
                    <p>${escapeHtml(description)}</p>
                </div>
                ${subjects.length > 0 ? `
                    <div class="modal-subjects">
                        <h3>Temas</h3>
                        <div class="subjects-list">
                            ${subjects.map(s => `<span class="subject-tag">${escapeHtml(typeof s === 'string' ? s : s.name || '')}</span>`).join('')}
                        </div>
                    </div>
                ` : ''}
            </div>
        </div>
    `;

    openModal();
}

function createModalPlaceholder() {
    return `
        <div class="modal-cover-placeholder">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
            </svg>
            <span>Portada no disponible</span>
        </div>
    `;
}

// Funciones del modal
function openModal() {
    elements.modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeModal() {
    elements.modal.classList.add('hidden');
    document.body.style.overflow = '';
}

// Utilidades de UI
function showLoading(show) {
    state.isLoading = show;
    if (show) {
        elements.loading.classList.remove('hidden');
        elements.popularSection.classList.add('hidden');
    } else {
        elements.loading.classList.add('hidden');
    }
}

function showResults() {
    elements.searchResults.classList.remove('hidden');
    elements.popularSection.classList.add('hidden');
}

function hideResults() {
    elements.searchResults.classList.add('hidden');
    elements.popularSection.classList.remove('hidden');
}

function showNotification(message) {
    elements.notificationText.textContent = message;
    elements.notification.classList.remove('hidden');
    setTimeout(() => {
        elements.notification.classList.add('hidden');
    }, 3000);
}

// Escapar HTML para evitar XSS
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}