(() => {
  'use strict';
  const SUPABASE_URL = 'https://ncoqlyyrlcracitbnbay.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_iuyR1MsRfTK5sjrn4IUSag_Pl9Srpzy';
  const db = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY);
  window.db = db;
  const $ = (s, root = document) => root.querySelector(s);
  const base = $('meta[name="asset-base"]')?.content || (/\/pages\//i.test(location.pathname) ? '..' : '.');
  const url = path => new URL(base + '/' + path, location.href).href;
  const money = n => new Intl.NumberFormat('en-US', {style:'currency', currency:'USD'}).format(Number(n) || 0);
  let user = null;
  const sessionReady = (async () => {
    if (!db) return null;
    const {data,error} = await db.auth.getSession();
    if (error) throw error;
    user = data.session?.user || null;
    return user;
  })();
  sessionReady.catch(console.error);
  const redirectLogin = (returnTo = location.href) => {
    const target = new URL(url('pages/login.html'));
    target.searchParams.set('redirect', returnTo);
    location.href = target.href;
  };
  async function requireLogin(returnTo) {
    try {
      await sessionReady;
      if (!db) throw new Error('Supabase is unavailable. Check your internet connection.');
      const {data,error} = await db.auth.getSession();
      if (error) throw error;
      user = data.session?.user || null;
      if (user) return true;
      redirectLogin(returnTo);
      return false;
    } catch (e) { console.error(e); alert('Unable to check your login. Please try again.'); return false; }
  }
  const cartKey = () => user ? 'cart_v2:' + user.id : null;
  function getCart() {
    if (!cartKey()) return [];
    try {
      // Preserve quantities from the previous version for the first signed-in account on this browser.
      if (localStorage.getItem(cartKey()) === null && localStorage.getItem('cart_v2') !== null) {
        localStorage.setItem(cartKey(), localStorage.getItem('cart_v2'));
        localStorage.removeItem('cart_v2');
      }
      const items = JSON.parse(localStorage.getItem(cartKey()) || '[]');
      return Array.isArray(items) ? items.filter(i => i && i.id != null && Number.isInteger(i.qty) && i.qty > 0) : [];
    } catch { return []; }
  }
  function saveCart(cart) {
    if (!cartKey()) return;
    localStorage.setItem(cartKey(),JSON.stringify(cart));
    updateCartCount();
  }
  function setCartQty(id,delta) {
    const cart = getCart();
    const index = cart.findIndex(i => String(i.id) === String(id));
    if (index < 0 && delta > 0) cart.push({id,qty:delta});
    else if (index >= 0) {
      cart[index].qty += delta;
      if (cart[index].qty <= 0) cart.splice(index,1);
    }
    saveCart(cart);
  }
  function updateCartCount() {
    const el = $('#cart-count');
    if (el) el.textContent = String(getCart().reduce((s,i)=>s+i.qty,0));
  }
  function pulseCart() {
    const el=$('#cart-count'); if (!el) return;
    el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse');
  }
  function showToast(title='Added to cart',sub='Tap to view your cart') {
    let wrap=$('.toast-wrap');
    if (!wrap) {wrap=document.createElement('div');wrap.className='toast-wrap';wrap.setAttribute('aria-live','polite');document.body.append(wrap);}
    const toast=document.createElement('div');toast.className='toast';
    toast.innerHTML='<div class="toast-icon">✅</div><div class="toast-text"><div></div><div class="toast-sub"></div></div><div class="toast-actions"><a class="toast-link">View Cart</a></div>';
    $('.toast-text > div',toast).textContent=title;
    $('.toast-sub',toast).textContent=sub;
    $('.toast-link',toast).href=url('pages/cart.html');
    wrap.append(toast);setTimeout(()=>toast.remove(),3200);
  }
  let itemsPromise;
  function fetchItems() {
    if (!db) return Promise.reject(new Error('Supabase library could not load.'));
    if (!itemsPromise) itemsPromise=(async()=>{
      const [categories,products]=await Promise.all([
        db.from('Categories').select('id, name'),
        db.from('Products').select('id, name, description, Price, category_id, image_url')
      ]);
      if (categories.error) throw categories.error;
      if (products.error) throw products.error;
      const map=new Map((categories.data||[]).map(c=>[String(c.id),String(c.name).trim().toLowerCase()]));
      return (products.data||[]).map(p=>({id:p.id,name:String(p.name||'Product'),price:Number(p.Price),category:map.get(String(p.category_id))||'',image:String(p.image_url||'')}));
    })().catch(e=>{itemsPromise=null;throw e;});
    return itemsPromise;
  }
  function imageUrl(image) {
    if (/^https?:\/\//i.test(image)) return image;
    const path=String(image||'').replace(/^\.?\/?images\//i,'').replace(/^\/+/, '').replace(/^blankets\/star\.jpeg$/i,'blankets/star.jpeg');
    return url('images/'+(path||'clothing/scarf.jpeg'));
  }
  function card(item,mini=false) {
    const div=document.createElement('article');
    div.className=mini?'mini-card':'product card';
    div.dataset.product=String(item.id);
    div.innerHTML=mini?'<img loading="lazy"><div class="mini-body"><p class="mini-name"></p><p class="mini-price"></p><div class="mini-actions"><button type="button" class="btn" data-add>Add</button></div></div>':'<div class="product-media"><img loading="lazy"></div><div class="product-body"><h3 class="product-title"></h3><p class="product-price"></p><button class="btn" type="button" data-add>Add to Cart</button></div>';
    const img=$('img',div);img.src=imageUrl(item.image);img.alt=item.name;
    img.addEventListener('error',()=>{img.removeAttribute('src');img.alt='Image unavailable: '+item.name;},{once:true});
    $(mini?'.mini-name':'.product-title',div).textContent=item.name;
    $(mini?'.mini-price':'.product-price',div).textContent=money(item.price);
    $('button',div).setAttribute('aria-label','Add '+item.name+' to cart');
    return div;
  }
  let adding=false;
  async function handleAdd(e) {
    const product=e.target.closest('[data-product]');
    if (!product || adding) return;
    adding=true;
    try {
      const id=product.dataset.product;
      const returnTo=new URL(location.href);returnTo.searchParams.set('add',id);
      if (!(await requireLogin(returnTo.href))) return;
      setCartQty(id,1);pulseCart();showToast();
    } finally { adding=false; }
  }
  async function resumePendingAdd() {
    const current=new URL(location.href),id=current.searchParams.get('add');
    if (!id || !user) return;
    const items=await fetchItems();
    if (!items.some(i=>String(i.id)===id)) return;
    current.searchParams.delete('add');
    history.replaceState({},'',current.href);
    setCartQty(id,1);pulseCart();showToast('Added to cart','Your product was added after login');
  }
  function setupNav() {
    const toggle=$('#nav-toggle'),nav=$('#site-nav');if (!nav) return;
    toggle?.addEventListener('click',()=>toggle.setAttribute('aria-expanded',String(nav.classList.toggle('open'))));
    nav.addEventListener('click',e=>{if(e.target.closest('a')){nav.classList.remove('open');toggle?.setAttribute('aria-expanded','false');}});
    for (const a of nav.querySelectorAll('a')) {
      if (/\/(login|signup)\.html$/.test(new URL(a.href).pathname)) a.hidden=!!user;
    }
    if (!user) {
      const login=[...nav.querySelectorAll('a')].find(a=>/\/login\.html$/.test(new URL(a.href).pathname));
      if(login){
        login.textContent='Customer Login';
        const staffLogin=document.createElement('a');staffLogin.href=url('pages/staff-login.html');staffLogin.textContent='Staff Login';login.after(staffLogin);
      }
    }
    if (user) {
      const orders=document.createElement('a');orders.href=url('pages/orders.html');orders.textContent='My Orders';nav.append(orders);
      db.rpc('is_shop_staff').then(({data,error})=>{
        if(!error && data===true){const staff=document.createElement('a');staff.href=url('pages/staff.html');staff.textContent='Staff Dashboard';nav.append(staff);}
      }).catch(console.error);
      const logout=document.createElement('button');logout.type='button';logout.className='nav-logout';logout.textContent='Log out';
      logout.addEventListener('click',async()=>{logout.disabled=true;const {error}=await db.auth.signOut();if(error){alert(error.message);logout.disabled=false;}else location.href=url('index.html');});
      nav.append(logout);
    }
  }
  window.Shop={db,base,url,money,sessionReady,requireLogin,getCart,saveCart,setCartQty,updateCartCount,fetchItems,imageUrl};
  window.requireLogin=requireLogin;
  window.fetchItems=fetchItems;
  document.addEventListener('DOMContentLoaded',async()=>{
    try {await sessionReady;} catch(e){console.error(e);}
    updateCartCount();setupNav();
    const list=$('#product-list'),mini=$('#mini-carousel');
    if (list || mini) {
      try {
        const items=await fetchItems();
        const category=$('main')?.dataset.category;
        if (list) {
          const selected=category?items.filter(i=>i.category===category):items;
          list.replaceChildren(...selected.map(i=>card(i)));
          if(!selected.length) list.textContent='No products in this category yet.';
          list.addEventListener('click',handleAdd);
        }
        if (mini) {
          mini.replaceChildren(...items.slice(0,12).map(i=>card(i,true)));
          if(!items.length) mini.textContent='No products available yet.';
          mini.addEventListener('click',handleAdd);
          $('#mini-prev')?.addEventListener('click',()=>mini.scrollBy({left:-mini.clientWidth,behavior:'smooth'}));
          $('#mini-next')?.addEventListener('click',()=>mini.scrollBy({left:mini.clientWidth,behavior:'smooth'}));
        }
      } catch(e){console.error(e);for(const element of [list,mini]) if(element) element.textContent='Unable to load products. Please check your connection and Supabase permissions.';}
    }
    try {await resumePendingAdd();} catch(e){console.error(e);}
    const slides=[...document.querySelectorAll('.carousel-slide')];let index=0;
    if(slides.length>1)setInterval(()=>{slides[index].classList.remove('active');index=(index+1)%slides.length;slides[index].classList.add('active');},5000);
  });
})();
