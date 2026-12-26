(() => {
  'use strict';
  document.addEventListener('DOMContentLoaded', async () => {
    const shop=window.Shop, list=document.getElementById('cart-items'), total=document.getElementById('cart-total'), checkout=document.getElementById('checkout-button');
    if(!list||!total||!checkout) return;
    checkout.disabled=true;
    list.textContent='Checking login…';
    if(!shop || !(await shop.requireLogin())) return;
    const status=document.getElementById('checkout-status');
    let products, placing=false;
    try {products=await shop.fetchItems();} catch(e){console.error(e);list.textContent='Unable to load your cart. Please refresh and try again.';return;}
    const byId=new Map(products.map(p=>[String(p.id),p]));
    function render() {
      list.replaceChildren();let sum=0,unavailable=false;
      const cart=shop.getCart();
      for(const line of cart) {
        const product=byId.get(String(line.id));
        const row=document.createElement('div');row.className='cart-row';
        row.innerHTML='<div class="cart-thumb"></div><div class="cart-meta"><div class="cart-name"></div><div class="muted unit-price"></div><div class="cart-qty"><button type="button" class="qty-btn" data-delta="-1" aria-label="Decrease quantity">−</button><span class="qty-num"></span><button type="button" class="qty-btn" data-delta="1" aria-label="Increase quantity">+</button><button type="button" class="link-danger" data-remove>Remove</button></div></div><div class="cart-line"></div>';
        row.dataset.id=String(line.id);
        const q=s=>row.querySelector(s);
        q('.cart-name').textContent=product?.name||'Unavailable product';
        q('.qty-num').textContent=line.qty;
        if(product&&Number.isFinite(product.price)&&product.price>=0) {
          const img=document.createElement('img');img.src=shop.imageUrl(product.image);img.alt=product.name;
          img.addEventListener('error',()=>img.remove(),{once:true});
          q('.cart-thumb').append(img);
          q('.unit-price').textContent=shop.money(product.price)+' each';
          q('.cart-line').textContent=shop.money(product.price*line.qty);
          sum+=product.price*line.qty;
        }else{unavailable=true;q('.unit-price').textContent='Please remove this item before checkout.';q('[data-delta="1"]').disabled=true;}
        list.append(row);
      }
      if(!cart.length){const empty=document.createElement('p');empty.className='empty-state muted';empty.textContent='Your cart is empty. Continue shopping to add products.';list.append(empty);}
      total.textContent='Total: '+shop.money(sum);
      checkout.disabled=placing||!cart.length||unavailable;
    }
    list.addEventListener('click',async e=>{
      const button=e.target.closest('button'),row=button?.closest('[data-id]');if(!row||placing)return;
      if(!(await shop.requireLogin()))return;
      if(button.hasAttribute('data-remove'))shop.saveCart(shop.getCart().filter(i=>String(i.id)!==row.dataset.id));
      else shop.setCartQty(row.dataset.id,Number(button.dataset.delta));
      if(status) status.textContent='';
      render();
    });
    checkout.addEventListener('click',async()=>{
      if(placing)return;
      placing=true;checkout.disabled=true;
      try {
        if(!(await shop.requireLogin()))return;
        const cart=shop.getCart();
        if(!cart.length)return;
        if(!window.confirm('Place this order? No online payment will be collected.'))return;
        const {data:sessionData,error:sessionError}=await shop.db.auth.getSession();
        if(sessionError||!sessionData.session)throw new Error('Please log in again.');
        const storageKey='checkout_pending:'+sessionData.session.user.id;
        const snapshot=JSON.stringify(cart);
        let pending;
        try{pending=JSON.parse(sessionStorage.getItem(storageKey)||'null');}catch{}
        if(!pending||pending.cart!==snapshot){pending={cart:snapshot,id:crypto.randomUUID()};sessionStorage.setItem(storageKey,JSON.stringify(pending));}
        status.textContent='Placing your order…';
        const {data,error}=await shop.db.rpc('place_shop_order',{p_items:cart,p_request_id:pending.id});
        if(error)throw error;
        shop.saveCart([]);sessionStorage.removeItem(storageKey);
        status.textContent='Order #'+data+' received! No online payment collected. See My Orders.';
      }catch(e){console.error(e);status.textContent='Order could not be confirmed. Please retry or check My Orders.';}
      finally{placing=false;render();}

    });
    render();
  });
})();
