const tg = window.Telegram.WebApp;
tg.expand();
tg.ready();

// Apply Telegram theme
function applyTheme() {
  const theme = tg.themeParams;
  document.documentElement.style.setProperty('--tg-bg-color', theme.bg_color || '#ffffff');
  document.documentElement.style.setProperty('--tg-text-color', theme.text_color || '#000000');
  document.documentElement.style.setProperty('--tg-accent-text-color', theme.accent_text_color || '#2481cc');
  document.documentElement.style.setProperty('--tg-secondary-bg-color', theme.secondary_bg_color || '#f0f0f0');
}
applyTheme();
tg.onEvent('themeChanged', applyTheme);

// User greeting
const user = tg.initDataUnsafe.user || {};
document.getElementById('greeting').innerHTML = 
  `Hello, <b>${user.first_name || 'there'}</b> 👋`;

// Cart
let cart = [];

// Render products
function renderProducts(filteredProducts = products) {
  const container = document.getElementById('products');
  container.innerHTML = '';

  filteredProducts.forEach(product => {
    const card = document.createElement('div');
    card.className = 'product-card';

    let mediaHTML = '';
    if (product.video) {
      mediaHTML = `
        <video src="${product.video}" muted loop playsinline 
               onmouseover="this.play()" onmouseout="this.pause()">
        </video>`;
    } else if (product.image) {
      mediaHTML = `<img src="${product.image}" alt="${product.name}">`;
    }

    const priceButtons = product.prices.map(tier => `
      <button onclick="addToCart(${product.id}, ${tier.qty}, ${tier.price})">
        ${tier.qty} pcs — $${tier.price} each
      </button>
    `).join('');

    card.innerHTML = `
      ${mediaHTML}
      <div class="product-info">
        <h3>${product.name}</h3>
        <p>${product.description}</p>
        <div class="price-tiers">
          ${priceButtons}
        </div>
      </div>
    `;
    container.appendChild(card);
  });
}

// Add to cart
window.addToCart = function(productId, qty, unitPrice) {
  const product = products.find(p => p.id === productId);
  if (!product) return;

  const existing = cart.find(item => item.productId === productId && item.qty === qty);
  
  if (existing) {
    existing.quantity = (existing.quantity || 1) + 1;
  } else {
    cart.push({
      productId: product.id,
      name: product.name,
      qty: qty,
      unitPrice: unitPrice,
      total: qty * unitPrice,
      quantity: 1
    });
  }

  updateCartUI();
  tg.HapticFeedback.impactOccurred('light'); // nice vibration
};

// Update cart display
function updateCartUI() {
  const count = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);
  const total = cart.reduce((sum, item) => sum + (item.total * (item.quantity || 1)), 0);

  document.getElementById('cart-count').textContent = count;
  document.getElementById('cart-total').textContent = `$${total}`;
}

// Search functionality
document.getElementById('search').addEventListener('input', (e) => {
  const term = e.target.value.toLowerCase();
  const filtered = products.filter(p => 
    p.name.toLowerCase().includes(term) || 
    p.description.toLowerCase().includes(term)
  );
  renderProducts(filtered);
});

// Cart Modal
const modal = document.getElementById('cart-modal');
document.getElementById('view-cart-btn').addEventListener('click', () => {
  showCartModal();
});

document.getElementById('close-modal').addEventListener('click', () => {
  modal.classList.add('hidden');
});

function showCartModal() {
  const itemsContainer = document.getElementById('cart-items');
  itemsContainer.innerHTML = '';
  let total = 0;

  cart.forEach((item, index) => {
    const itemTotal = item.total * (item.quantity || 1);
    total += itemTotal;

    const div = document.createElement('div');
    div.className = 'cart-item';
    div.style.marginBottom = '12px';
    div.innerHTML = `
      <strong>${item.name}</strong> × ${item.qty} pcs<br>
      <small>$${item.unitPrice} each × ${item.quantity || 1}</small><br>
      <span>Subtotal: $${itemTotal}</span>
      <button onclick="removeFromCart(${index})" style="float:right; color:red;">Remove</button>
    `;
    itemsContainer.appendChild(div);
  });

  document.getElementById('modal-total').textContent = `$${total}`;
  modal.classList.remove('hidden');
}

window.removeFromCart = function(index) {
  cart.splice(index, 1);
  showCartModal();
  updateCartUI();
};

// Checkout - Send Order
document.getElementById('checkout-btn').addEventListener('click', () => {
  if (cart.length === 0) {
    tg.showAlert("Your cart is empty!");
    return;
  }

  const orderData = {
    user: {
      id: user.id,
      name: user.first_name + (user.last_name ? ' ' + user.last_name : ''),
      username: user.username || 'No username'
    },
    items: cart.map(item => ({
      name: item.name,
      quantity: item.qty * (item.quantity || 1),
      unitPrice: item.unitPrice,
      subtotal: item.total * (item.quantity || 1)
    })),
    total: cart.reduce((sum, item) => sum + (item.total * (item.quantity || 1)), 0),
    timestamp: new Date().toISOString(),
    notes: prompt("Any special shipping notes or address?") || "No notes provided"
  };

  // Send to your backend (replace with your actual Vercel / Render URL later)
  fetch('https://your-backend-url.vercel.app/send-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(orderData)
  })
  .then(() => {
    tg.showAlert("✅ Order sent successfully to the group!");
    cart = []; // clear cart
    updateCartUI();
    modal.classList.add('hidden');
    tg.close(); // optional: close the mini app
  })
  .catch(err => {
    tg.showAlert("⚠️ Error sending order. Please try again.");
    console.error(err);
  });
});

// Initialize
renderProducts();
updateCartUI();