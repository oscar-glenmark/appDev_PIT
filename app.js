// ===================================================================
// 1. SETUP VARIABLES
// ===================================================================
// API_URL: The web address we use to ask the external server for recipe data.
// debounceTimer: A timer used to wait a split second after you stop typing before running a search, so the app doesn't lag.
const API_URL = 'https://www.themealdb.com/api/json/v1/1/';
let debounceTimer;


// ===================================================================
// 2. THE LOCAL STORAGE DATABASE (DB)
// ===================================================================
// This handles saving and loading your favorite recipes directly to your browser's memory, so they don't disappear when you refresh.
const DB = {
    // getFavorites: Grabs your saved recipes. If nothing is saved yet, it returns an empty list [].
    getFavorites: () => JSON.parse(localStorage.getItem('fav_recipes')) || [],
    // saveFavorites: Takes your updated list of favorites and writes it to the browser memory.
    saveFavorites: (data) => localStorage.setItem('fav_recipes', JSON.stringify(data))
};


// ===================================================================
// 3. THE ELEMENT FINDER LIST (el)
// ===================================================================
// This is a neat directory of all the HTML elements we need to control. Finding them once here saves computing power later.
const el = {
    navSearch: document.getElementById('nav-search'),
    navFavorites: document.getElementById('nav-favorites'),
    favCount: document.getElementById('fav-count'),
    searchSection: document.getElementById('search-section'),
    favoritesSection: document.getElementById('favorites-section'),
    searchInput: document.getElementById('search-input'),
    clearSearch: document.getElementById('clear-search'),
    searchHistory: document.getElementById('search-history'),
    filterCategory: document.getElementById('filter-category'),
    filterArea: document.getElementById('filter-area'),
    resultsCount: document.getElementById('results-count'),
    loadingSpinner: document.getElementById('loading-spinner'),
    recipeGrid: document.getElementById('recipe-grid'),
    favoritesGrid: document.getElementById('favorites-grid'),
    favoritesEmpty: document.getElementById('favorites-empty'),
    recipeModal: document.getElementById('recipe-modal'),
    modalBodyContent: document.getElementById('modal-body-content'),
    closeModalBtn: document.getElementById('close-modal-btn'),
    closeModalBg: document.getElementById('close-modal-bg'),
    toastContainer: document.getElementById('toast-container')
};


// ===================================================================
// 4. THE WELCOME START TRIGGER
// ===================================================================
// This acts like a setup switch. As soon as the webpage finishes loading, it automatically runs these four setup steps.
document.addEventListener('DOMContentLoaded', () => {
    updateFavBadge();          // Checks and displays how many favorites you have saved.
    renderSearchHistory();     // Shows your most recent search keywords on screen.
    fetchRecipesByTerm('chicken'); // Shows chicken recipes right away so the screen isn't empty.
    setupEventListeners();     // Turns on all the button clicks and input fields.
});


// ===================================================================
// 5. MAKING THE BUTTONS WORK (EVENT LISTENERS)
// ===================================================================
// This function attaches instructions to your buttons so they react whenever you click them or type in them.
function setupEventListeners() {
    // When you click 'Search Recipes' in the navbar, show the search page.
    el.navSearch.addEventListener('click', () => switchTab('search'));
    
    // When you click 'My Favorites' in the navbar, show the favorites page and load your saved food.
    el.navFavorites.addEventListener('click', () => { switchTab('favorites'); loadFavoritesView(); });

    // Tracks what you type in the search bar.
    el.searchInput.addEventListener('input', (e) => {
        // If there's text, show the 'X' button to clear it. Otherwise, hide the 'X'.
        if(e.target.value.length > 0) el.clearSearch.classList.remove('hidden');
        else el.clearSearch.classList.add('hidden');
        
        // This is the "Debounce" control. It cancels the previous timer and sets a new 450ms delay,
        // making sure the app waits until you finish typing before it fires a server request.
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => { executeSearch(); }, 450);
    });
    
    // Clicking the 'X' button empties the search bar, hides itself, and refreshes the search results.
    el.clearSearch.addEventListener('click', () => {
        el.searchInput.value = '';
        el.clearSearch.classList.add('hidden');
        executeSearch();
    });

    // Run a brand-new search instantly whenever you change the Category or Region dropdown filters.
    el.filterCategory.addEventListener('change', executeSearch);
    el.filterArea.addEventListener('change', executeSearch);
    
    // Close the recipe detail window if you click the 'X' button or click anywhere on the dark background.
    el.closeModalBtn.addEventListener('click', closeModal);
    el.closeModalBg.addEventListener('click', closeModal);
}


// ===================================================================
// 6. TABS PAGE SWITCHER
// ===================================================================
// This hides one screen and reveals the other depending on what you clicked, changing the text styles to show which tab is active.
function switchTab(tab) {
    if(tab === 'search') {
        el.searchSection.classList.remove('hidden'); // Show search section
        el.favoritesSection.classList.add('hidden'); // Hide favorites section
        // Turn the search button text green and underlined, reset the favorites text to gray.
        el.navSearch.className = "text-emerald-600 border-b-2 border-emerald-500 font-medium px-2 py-1 cursor-pointer text-sm sm:text-base whitespace-nowrap";
        el.navFavorites.className = "text-slate-500 hover:text-emerald-500 font-medium px-2 py-1 transition-colors relative cursor-pointer text-sm sm:text-base whitespace-nowrap";
    } else {
        el.searchSection.classList.add('hidden'); // Hide search section
        el.favoritesSection.classList.remove('hidden'); // Show favorites section
        // Turn the favorites button text green and underlined, reset the search text to gray.
        el.navFavorites.className = "text-emerald-600 border-b-2 border-emerald-500 font-medium px-2 py-1 relative cursor-pointer text-sm sm:text-base whitespace-nowrap";
        el.navSearch.className = "text-slate-500 hover:text-emerald-500 font-medium px-2 py-1 transition-colors cursor-pointer text-sm sm:text-base whitespace-nowrap";
    }
}


// ===================================================================
// 7. POP-UP NOTIFICATION BUBBLES (TOASTS)
// ===================================================================
// Creates a little slide-up alert bubble at the bottom right of the screen that tells you what just happened, then deletes itself.
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    
    // Decide the background color and icon based on whether it's a success, info alert, or delete notice.
    const bgClass = type === 'success' ? 'bg-emerald-600' : type === 'info' ? 'bg-blue-600' : 'bg-rose-600';
    const iconClass = type === 'success' ? 'fa-circle-check' : type === 'info' ? 'fa-circle-info' : 'fa-trash-can';
    
    // Give it styles and inject the text.
    toast.className = `${bgClass} text-white px-3.5 py-2.5 rounded-xl shadow-xl flex items-center gap-2.5 text-xs sm:text-sm transform translate-y-4 opacity-0 transition-all duration-300 pointer-events-auto w-full max-w-xs sm:max-w-md ml-auto`;
    toast.innerHTML = `<i class="fa-solid ${iconClass} text-sm shrink-0"></i> <span class="truncate">${message}</span>`;
    
    // Inject it into the page container, make it fade/slide into view, then set a timer to fade it out and erase it after 3 seconds.
    el.toastContainer.appendChild(toast);
    setTimeout(() => { toast.classList.remove('translate-y-4', 'opacity-0'); }, 10);
    
    setTimeout(() => {
        toast.classList.add('opacity-0', 'translate-y-2');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}


// ===================================================================
// 8. RECENT HISTORY CONTROLLER
// ===================================================================
// Keeps track of your last 4 searches in a list, removes duplicates, and updates your browser storage.
function updateSearchHistory(term) {
    if(!term || term.trim() === '') return; // Stop if the input is completely empty.
    
    let history = JSON.parse(localStorage.getItem('search_history')) || [];
    // Remove the word if it already existed in history to avoid repeating buttons.
    history = history.filter(h => h.toLowerCase() !== term.toLowerCase());
    // Add the new word to the very beginning of the list.
    history.unshift(term); 
    // Keep only the top 4 recent terms.
    history = history.slice(0, 4); 
    
    localStorage.setItem('search_history', JSON.stringify(history));
    renderSearchHistory(); // Redraw the clickable history tags on the screen.
}


// ===================================================================
// 9. DRAWING THE HISTORY BUTTON TAGS
// ===================================================================
// This builds the actual clickable buttons for your recent searches underneath the search input bar.
function renderSearchHistory() {
    const history = JSON.parse(localStorage.getItem('search_history')) || [];
    if(history.length === 0) { el.searchHistory.innerHTML = ''; return; }
    
    // Generate the HTML for the little gray tags and combine them together.
    el.searchHistory.innerHTML = `<span class="text-xs text-slate-400 font-medium shrink-0">Recent:</span>` + history.map(term => 
        `<button onclick="applyHistorySearch('${term}')" class="bg-slate-200 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 px-2 py-0.5 rounded-md transition-colors text-xs font-semibold cursor-pointer max-w-[100px] sm:max-w-[150px] truncate">${term}</button>`
    ).join('');
}


// ===================================================================
// 10. SEARCH HISTORY CLICKER
// ===================================================================
// When you click one of those recent search history buttons, it copies that text back into the search input bar and searches it instantly.
window.applyHistorySearch = function(term) {
    el.searchInput.value = term;
    el.clearSearch.classList.remove('hidden');
    executeSearch();
};


// ===================================================================
// 11. THE CORE SEARCH ENGINE
// ===================================================================
// This figures out what you want to search for, makes a fetch request to the recipe API database, and handles multiple search criteria.
async function executeSearch() {
    const query = el.searchInput.value.trim();
    const cat = el.filterCategory.value;
    const area = el.filterArea.value;

    // Save the search word if there is one.
    if(query) updateSearchHistory(query);
    // If the input and filters are all empty, fall back to showing chicken recipes by default.
    if(!query && !cat && !area) { fetchRecipesByTerm('chicken'); return; }
    
    showSpinner(true); // Turn on the loading circle animation.
    try {
        let results = [];
        // Condition A: If you typed a text name, ask the server for matching names.
        if (query) {
            const response = await fetch(`${API_URL}search.php?s=${query}`);
            const data = await response.json();
            results = data.meals || [];
        // Condition B: If you just selected a category filter, pull items in that category.
        } else if (cat) {
            const response = await fetch(`${API_URL}filter.php?c=${cat}`);
            const data = await response.json();
            results = data.meals || [];
        // Condition C: If you just selected a region/area filter, pull items from that region.
        } else if (area) {
            const response = await fetch(`${API_URL}filter.php?a=${area}`);
            const data = await response.json();
            results = data.meals || [];
        }
        
        // Multi-Filter Fix: If you typed a word AND chose a category/region, use the cross-filter solver below.
        if (query && (cat || area)) { results = await crossFilterResults(results, cat, area); }
        
        renderRecipeCards(results); // Display the final results on your grid.
    } catch (err) {
        showToast("Connection to Server Interrupted", 'error');
    } finally { showSpinner(false); } // Turn off the loading circle animation.
}


// ===================================================================
// 12. BASIC TEXT RECURSIVE FETCH
// ===================================================================
// A simplified search function used to load the initial default recipes when the page first opens.
async function fetchRecipesByTerm(term) {
    showSpinner(true);
    try {
        const response = await fetch(`${API_URL}search.php?s=${term}`);
        const data = await response.json();
        renderRecipeCards(data.meals || []);
    } catch (e) {
        showToast("Failed to fetch recipes", 'error');
    } finally {
        showSpinner(false);
    }
}


// ===================================================================
// 13. THE ADVANCED DOUBLE FILTER SOLVER
// ===================================================================
// The API natively only allows filtering one thing at a time. This function loops through your text results and inspects them one-by-one to make sure they match your category/region selections too.
async function crossFilterResults(baseResults, cat, area) {
    // Limit to checking the first 12 items to save speed, fetching detailed data for each item simultaneously.
    let detailedMeals = await Promise.all(baseResults.slice(0, 12).map(async (m) => {
        const res = await fetch(`${API_URL}lookup.php?i=${m.idMeal}`);
        const d = await res.json();
        return d.meals ? d.meals[0] : null;
    }));
    
    // Keep the item only if it strictly matches your chosen dropdown selectors.
    return detailedMeals.filter(m => {
        if (!m) return false;
        let matchCat = cat ? m.strCategory === cat : true;
        let matchArea = area ? m.strArea === area : true;
        return matchCat && matchArea;
    });
}


// ===================================================================
// 14. LOADING SPINNER CONTROLLER
// ===================================================================
// Controls visibility of the loading wheel and makes the background grid look translucent while data loads.
function showSpinner(visible) {
    if(visible) { 
        el.loadingSpinner.classList.remove('hidden'); 
        el.recipeGrid.classList.add('opacity-30'); 
    } else { 
        el.loadingSpinner.classList.add('hidden'); 
        el.recipeGrid.classList.remove('opacity-30'); 
    }
}


// ===================================================================
// 15. DRAWING RECIPE CARDS ON THE GRID
// ===================================================================
// Takes an array of recipes and prints out clean, clickable layout boxes with photos and interaction buttons onto the page.
function renderRecipeCards(meals) {
    el.recipeGrid.innerHTML = ''; // Wipe out any previous content in the grid.
    
    // Display the count and show the system designer signature.
    el.resultsCount.innerText = `${meals.length} recipes located | System by Bossing's`;

    // If no food matches your search criteria, print a friendly notice.
    if(meals.length === 0) {
        el.recipeGrid.innerHTML = `<div class="col-span-full text-center py-12"><p class="text-sm sm:text-base text-slate-400 font-medium">No matched dishes found.</p></div>`;
        return;
    }

    // Loop through each recipe item and generate HTML card frames for it.
    meals.forEach(meal => {
        const card = document.createElement('div');
        card.className = "bg-white rounded-xl overflow-hidden shadow-xs hover:shadow-md border border-slate-100 flex flex-col group transition-all transform hover:-translate-y-1 w-full";
        card.innerHTML = `
                    <div class="relative overflow-hidden aspect-video bg-slate-100 shrink-0">
                        <img src="${meal.strMealThumb}" alt="${meal.strMeal}" loading="lazy" class="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300">
                        <span class="absolute top-2 right-2 bg-slate-900/70 text-white text-[10px] px-2 py-0.5 rounded-md backdrop-blur-xs font-semibold max-w-[100px] truncate">${meal.strArea || 'Global'}</span>
                    </div>
                    <div class="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-3">
                        <div class="space-y-1">
                            <span class="text-[10px] font-bold text-emerald-600 tracking-wide uppercase block truncate">${meal.strCategory || 'Recipe'}</span>
                            <h3 class="font-bold text-sm sm:text-base text-slate-800 leading-snug line-clamp-2 h-10 sm:h-12">${meal.strMeal}</h3>
                        </div>
                        <div class="grid grid-cols-2 gap-2 pt-1 mt-auto">
                            <button onclick="viewDetails('${meal.idMeal}')" class="w-full text-xs text-center py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap">
                                <i class="fa-solid fa-arrow-up-right-from-square mr-1 text-[10px]"></i> Details
                            </button>
                            <button onclick="saveToFavoritesAction('${meal.idMeal}')" class="w-full text-xs text-center py-2 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap">
                                <i class="fa-solid fa-heart mr-1 text-[10px]"></i> Save
                            </button>
                        </div>
                    </div>
                `;
        el.recipeGrid.appendChild(card);
    });
}


// ===================================================================
// 16. POP-UP WINDOW DETAILS MODAL
// ===================================================================
// Opens up a fully detailed view window of a single recipe, shows ingredients loops, full instructions, and links a YouTube player.
window.viewDetails = async function(id) {
    // Show a quick loader icon inside the popup layout while downloading data.
    el.modalBodyContent.innerHTML = `<div class="p-16 text-center w-full"><div class="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500 mx-auto"></div></div>`;
    el.recipeModal.classList.remove('hidden'); // Reveal modal view pane.
    document.body.style.overflow = 'hidden'; // Stop the page background behind the popup from scrolling.

    try {
        const response = await fetch(`${API_URL}lookup.php?i=${id}`);
        const data = await response.json();
        const meal = data.meals[0];

        // Loop through the fields (1 to 20) to filter out missing ingredients and compile a neat layout list.
        let ingredientsHTML = '';
        for(let i=1; i<=20; i++) {
            if(meal[`strIngredient${i}`]) {
                ingredientsHTML += `<li class="flex items-start gap-2 text-xs bg-slate-50/80 px-2.5 py-2 rounded-lg border border-slate-100 text-slate-700">
                            <span class="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0 mt-1.5"></span>
                            <span class="break-words leading-tight"><strong>${meal[`strMeasure${i}`] || ''}</strong> ${meal[`strIngredient${i}`]}</span>
                        </li>`;
            }
        }

        // Draw the full responsive layout frame inside the scrollable modal container.
        el.modalBodyContent.innerHTML = `
            <div class="flex flex-col md:flex-row w-full min-h-full">
                <div class="w-full md:w-5/12 bg-slate-100 relative aspect-video md:aspect-auto md:min-h-full shrink-0">
                    <img src="${meal.strMealThumb}" alt="${meal.strMeal}" class="w-full h-full object-cover md:absolute md:inset-0">
                </div>
                <div class="p-5 sm:p-6 w-full md:w-7/12 space-y-5 text-slate-700">
                    <div class="pr-6">
                        <div class="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider mb-0.5">
                            <span class="text-emerald-600">${meal.strCategory}</span>
                            <span class="text-slate-300">•</span>
                            <span class="text-slate-500">${meal.strArea}</span>
                        </div>
                        <h2 class="text-xl font-black tracking-tight text-slate-900 leading-tight break-words">${meal.strMeal}</h2>
                    </div>
                    <div>
                        <h3 class="text-[11px] font-bold uppercase text-slate-400 tracking-wider mb-2">Ingredients Needed</h3>
                        <ul class="grid grid-cols-1 min-[400px]:grid-cols-2 gap-1.5">${ingredientsHTML}</ul>
                    </div>
                    <div>
                        <h3 class="text-[11px] font-bold uppercase text-slate-400 tracking-wider mb-2">Instructions</h3>
                        <p class="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line bg-slate-50/60 p-4 rounded-xl border border-slate-200/60 font-medium break-words">${meal.strInstructions}</p>
                    </div>
                    ${meal.strYoutube ? `
                    <div class="pt-1">
                        <a href="${meal.strYoutube}" target="_blank" class="inline-flex items-center justify-center w-full sm:w-auto gap-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs px-4 py-2.5 rounded-xl transition-all shadow-md shadow-rose-600/10 whitespace-nowrap">
                            <i class="fa-brands fa-youtube text-base"></i> Watch YouTube Tutorial
                        </a>
                    </div>` : ''}
                </div>
            </div>
        `;
    } catch (err) {
        el.modalBodyContent.innerHTML = `<p class="p-8 text-center text-rose-500 text-xs sm:text-sm font-semibold">Could not retrieve recipe details.</p>`;
    }
};

// Hides the popup view window and re-enables background scrolling.
function closeModal() { el.recipeModal.classList.add('hidden'); document.body.style.overflow = ''; }


// ===================================================================
// ========================== CRUD OPERATIONS ========================
// ===================================================================


// 1. [C]REATE: SAVE RECIPE TO FAVORITES
// Fetches detailed recipe statistics from the API and pushes a new recipe entry item into local storage array database.
window.saveToFavoritesAction = async function(id) {
    const list = DB.getFavorites();
    // Safety check: Don't add it if the item ID is already inside your favorites book.
    if(list.some(item => item.idMeal === id)) {
        showToast("Recipe is already in favorites!", 'info');
        return;
    }
    try {
        const res = await fetch(`${API_URL}lookup.php?i=${id}`);
        const d = await res.json();
        const meal = d.meals[0];

        // Format a neat new blueprint object featuring default editable notes and template ratings.
        const favoriteObject = {
            idMeal: meal.idMeal,
            strMeal: meal.strMeal,
            strMealThumb: meal.strMealThumb,
            strCategory: meal.strCategory,
            strInstructions: meal.strInstructions,
            personalNotes: "Click the notes button to change this text.",
            userRating: 4
        };

        list.push(favoriteObject); // Append to list array.
        DB.saveFavorites(list);   // Write array back to local storage database.
        updateFavBadge();         // Update number count bubble on screen.
        showToast("Recipe Saved!", 'success');
    } catch (e) {
        showToast("Error processing data variables", 'error');
    }
};


// 2. [R]EAD: GENERATE FAVORITES CONTAINER VIEW
// Pulls all saved data items out of Local Storage and loops through them to draw your customized personal cookbook page.
function loadFavoritesView() {
    const favorites = DB.getFavorites();
    el.favoritesGrid.innerHTML = ''; // Wipe current screen layout.

    // If zero recipes are saved, reveal the blank empty slate state notice card.
    if(favorites.length === 0) { el.favoritesEmpty.classList.remove('hidden'); return; }
    el.favoritesEmpty.classList.add('hidden');

    // Build unique horizontal display cards for each favorite recipe item.
    favorites.forEach(recipe => {
        const itemRow = document.createElement('div');
        itemRow.id = `fav-card-${recipe.idMeal}`;
        itemRow.className = "bg-white rounded-xl overflow-hidden shadow-xs border border-slate-100 flex flex-col min-[540px]:flex-row transition-all w-full";
        
        // Loop 5 times to render interactive yellow/empty stars based on the saved user rating value.
        let starContainer = '';
        for(let s=1; s<=5; s++) {
            starContainer += `<i onclick="rateRecipe('${recipe.idMeal}', ${s})" class="${s <= recipe.userRating ? 'fa-solid' : 'fa-regular'} fa-star text-amber-400 cursor-pointer text-[11px] mr-0.5"></i>`;
        }

        itemRow.innerHTML = `
            <div class="w-full min-[540px]:w-2/5 bg-slate-100 relative aspect-video min-[540px]:aspect-auto min-h-[140px]">
                <img src="${recipe.strMealThumb}" alt="${recipe.strMeal}" class="w-full h-full object-cover absolute inset-0">
            </div>
            <div class="p-3 sm:p-4 min-[540px]:w-3/5 flex flex-col justify-between gap-3">
                <div class="space-y-1.5">
                    <div class="flex items-center justify-between gap-2">
                        <span class="text-[10px] font-bold text-emerald-500 uppercase block truncate">${recipe.strCategory}</span>
                        <div class="flex items-center shrink-0">${starContainer}</div>
                    </div>
                    <h3 class="font-bold text-sm sm:text-base text-slate-800 leading-tight line-clamp-1">${recipe.strMeal}</h3>
                    <div class="bg-slate-50 p-2 rounded-lg border border-slate-100/80">
                        <span class="block text-[9px] uppercase font-bold text-slate-400 tracking-wider mb-0.5">My Kitchen Notes:</span>
                        <p id="note-text-${recipe.idMeal}" class="text-[11px] text-slate-500 italic font-medium line-clamp-2 leading-tight">"${recipe.personalNotes}"</p>
                    </div>
                </div>
                <div class="flex justify-between items-center gap-2 pt-2 border-t border-slate-100 mt-auto">
                    <div class="flex gap-1">
                        <button onclick="editNotesAction('${recipe.idMeal}')" class="px-2 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 font-semibold rounded-md transition-colors cursor-pointer text-slate-700 whitespace-nowrap">
                            <i class="fa-solid fa-pen-to-square mr-1 text-[10px]"></i> Notes
                        </button>
                        <button onclick="viewDetails('${recipe.idMeal}')" class="px-2 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 font-semibold rounded-md transition-colors cursor-pointer text-slate-700">
                            <i class="fa-solid fa-eye text-[10px]"></i>
                        </button>
                    </div>
                    <button onclick="deleteFavoriteAction('${recipe.idMeal}')" class="px-2 py-1.5 text-xs bg-rose-50 text-rose-600 hover:bg-rose-100 font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap">
                        <i class="fa-solid fa-trash-can mr-1 text-[10px]"></i> Delete
                    </button>
                </div>
            </div>
        `;
        el.favoritesGrid.appendChild(itemRow);
    });
}


// 3. [U]PDATE: EDITING PERSONAL NOTES
// Pops up a simple input box asking you to overwrite your custom notes string for a recipe, then updates the layout text node smoothly.
window.editNotesAction = async function(id) {
    const list = DB.getFavorites();
    const index = list.findIndex(item => item.idMeal === id);
    if(index === -1) return;

    const currentNote = list[index].personalNotes;
    const userPromptValue = prompt("Update notes for this recipe:", currentNote);
    if(userPromptValue === null) return; // Stop if you hit cancel.
    
    // Fallback to placeholder text if you erase everything.
    list[index].personalNotes = userPromptValue.trim() || "No notes appended yet.";
    DB.saveFavorites(list); 
    
    // Hot-swap text value inside the card component instantly without rebuilding the whole layout.
    const noteTarget = document.getElementById(`note-text-${id}`);
    if(noteTarget) noteTarget.innerText = `"${list[index].personalNotes}"`;
    showToast("Note Updated!", 'info');
};


// 3b. [U]PDATE: CHANGE STAR RATINGS SCORE
// Modifies the 1-5 item ranking number inside storage, then updates card interface elements.
window.rateRecipe = function(id, rating) {
    const list = DB.getFavorites();
    const index = list.findIndex(item => item.idMeal === id);
    if(index !== -1) {
        list[index].userRating = rating;
        DB.saveFavorites(list);
        loadFavoritesView(); // Redraw view panel grids to accurately recolor stars.
        showToast("Rating Updated!", 'info');
    }
};


// 4. [D]ELETE: REMOVE A SAVED ITEM
// Drops a target item out of your Local Storage arrays and plays a fade-out card animation before erasing it from HTML flow.
window.deleteFavoriteAction = async function(id) {
    if(!confirm("Remove this recipe from your favorites?")) return; // Stop if you hit cancel.
    
    let list = DB.getFavorites();
    list = list.filter(item => item.idMeal !== id); // Exclude the deleted recipe card ID.
    DB.saveFavorites(list); 
    
    const targetDOMElement = document.getElementById(`fav-card-${id}`);
    if(targetDOMElement) {
        // Apply Tailwind shrinking and fading styling rules for a smooth UI deletion effect.
        targetDOMElement.classList.add('scale-95', 'opacity-0');
        setTimeout(() => {
            targetDOMElement.remove();
            if(list.length === 0) el.favoritesEmpty.classList.remove('hidden');
        }, 250); // Wait for the 250ms animation to finish before removing the element entirely.
    }
    updateFavBadge(); // Recalculate numbers.
    showToast("Recipe Deleted!", 'error');
};


// ===================================================================
// UTILITY FUNCTIONS
// ===================================================================
// Updates the little round badge counter bubble on your navigation header.
function updateFavBadge() {
    const count = DB.getFavorites().length;
    if(count > 0) { 
        el.favCount.innerText = count; 
        el.favCount.classList.remove('hidden'); 
    } else { 
        el.favCount.classList.add('hidden'); 
    }
}