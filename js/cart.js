(() => {
  'use strict';
  document.addEventListener('DOMContentLoaded', async () => {
    const shop=window.Shop, list=document.getElementById('cart-items'), total=document.getElementById('cart-total'), checkout=document.getElementById('checkout-button');
    if(!list||!total||!checkout) return;
    checkout.disabled=true;
    list.textContent='Checking login…';
    if(!shop || !(await shop.requireLogin())) return;
    const status=document.getElementById('checkout-status');
    let products;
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
      checkout.disabled=!cart.length||unavailable;
    }
    list.addEventListener('click',async e=>{
      const button=e.target.closest('button'),row=button?.closest('[data-id]');if(!row)return;
      if(!(await shop.requireLogin()))return;
      if(button.hasAttribute('data-remove'))shop.saveCart(shop.getCart().filter(i=>String(i.id)!==row.dataset.id));
      else shop.setCartQty(row.dataset.id,Number(button.dataset.delta));
      if(status) status.textContent='';
      render();
    });
    checkout.addEventListener('click',async()=>{
      if(!(await shop.requireLogin()))return;
      if(status)status.textContent='Checkout is a demo. No payment or order is submitted.';
    });
    render();
  });
})();
