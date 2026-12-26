(() => {
 'use strict';
 document.addEventListener('DOMContentLoaded',async()=>{
   const shop=window.Shop,status=document.getElementById('orders-status'),list=document.getElementById('orders-list');
   if(!shop||!(await shop.requireLogin()))return;
   try{
     const {data:session,error:authError}=await shop.db.auth.getSession();
     if(authError||!session.session)throw new Error('Login required');
     const {data,error}=await shop.db.from('shop_orders').select('id,status,total,created_at,shop_order_items(product_name,quantity,unit_price)').eq('user_id',session.session.user.id).order('created_at',{ascending:false});
     if(error)throw error;
     status.textContent=data.length?'Your order history.':'You have not placed any orders yet.';
     const text=(tag,value)=>{const el=document.createElement(tag);el.textContent=value;return el;};
     data.forEach(o=>{
       const row=document.createElement('article');row.className='staff-row card';
       row.append(text('h3','Order #'+o.id+' · '+shop.money(o.total)),text('p',o.status[0].toUpperCase()+o.status.slice(1)+' · '+new Date(o.created_at).toLocaleString()));
       const ul=document.createElement('ul');(o.shop_order_items||[]).forEach(i=>ul.append(text('li',i.product_name+' × '+i.quantity+' · '+shop.money(i.unit_price*i.quantity))));row.append(ul);list.append(row);
     });
   }catch(e){console.error(e);status.textContent='Unable to load orders. Please check your connection and try again.';}
 });
})();
