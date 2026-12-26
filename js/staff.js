(() => {
 'use strict';
 const $=id=>document.getElementById(id), shop=window.Shop, db=shop?.db, status=$('staff-status');
 const text=(tag,value,cls)=>{const el=document.createElement(tag);el.textContent=value;if(cls)el.className=cls;return el;};
 const notify=(msg)=>status.textContent=msg;
 let categories=[],editing=null,busy=false;
 function date(value){return new Date(value).toLocaleString();}
 async function request(p){const result=await p;if(result.error)throw result.error;return result.data;}
 function clearEditor(){editing=null;$('product-form').reset();$('product-editor').hidden=true;}
 function edit(p){editing=p?.id??null;$('editor-title').textContent=p?'Edit Product':'New Product';$('product-name').value=p?.name||'';$('product-price').value=p?.Price??'';$('product-category').value=p?.category_id??'';$('product-image').value=p?.image_url||'';$('product-description').value=p?.description||'';$('product-editor').hidden=false;$('product-name').focus();}
 async function products(){
   const rows=await request(db.from('Products').select('id,name,description,Price,category_id,image_url').order('name'));
   const wrap=$('staff-products');wrap.replaceChildren();
   if(!rows.length)wrap.append(text('p','No products found.','muted'));
   rows.forEach(p=>{
     const row=text('article','','staff-row staff-product');
     const img=document.createElement('img');img.src=shop.imageUrl(p.image_url);img.alt=p.name;img.addEventListener('error',()=>img.removeAttribute('src'),{once:true});
     const info=document.createElement('div');info.append(text('h3',p.name),text('p',shop.money(p.Price)+' · '+(categories.find(c=>String(c.id)===String(p.category_id))?.name||'Unknown category'),'muted'));
     const button=text('button','Edit','btn btn-secondary');button.type='button';button.addEventListener('click',()=>edit(p));row.append(img,info,button);wrap.append(row);
   });
 }
 async function orders(){
   const rows=await request(db.from('shop_orders').select('id,customer_email,status,total,created_at,shop_order_items(product_name,quantity,unit_price)').order('created_at',{ascending:false}).limit(200));
   const wrap=$('staff-orders');wrap.replaceChildren();
   if(!rows.length)wrap.append(text('p','No orders yet.','muted'));
   rows.forEach(o=>{
     const row=text('article','','staff-row');row.append(text('h3','Order #'+o.id+' · '+shop.money(o.total)),text('p',(o.customer_email||'Customer')+' · '+date(o.created_at),'muted'));
     const ul=document.createElement('ul');(o.shop_order_items||[]).forEach(i=>ul.append(text('li',i.product_name+' × '+i.quantity+' · '+shop.money(i.unit_price*i.quantity))));row.append(ul);
     const select=document.createElement('select');select.setAttribute('aria-label','Order status for order '+o.id);
     ['pending','processing','completed','cancelled'].forEach(s=>{const opt=text('option',s[0].toUpperCase()+s.slice(1));opt.value=s;select.append(opt);});select.value=o.status;
     const btn=text('button','Save Status','btn btn-secondary');btn.type='button';btn.addEventListener('click',async()=>{btn.disabled=true;try{const updated=await request(db.from('shop_orders').update({status:select.value}).eq('id',o.id).select('id'));if(!updated?.length)throw new Error('Order not updated');notify('Order #'+o.id+' updated.');}catch(e){console.error(e);notify('Could not update the order.');}finally{btn.disabled=false;}});
     row.append(select,btn);wrap.append(row);
   });
 }
 async function feedback(){
   const rows=await request(db.from('feedback').select('id,rating,message,created_at').order('created_at',{ascending:false}).limit(200));
   const wrap=$('staff-feedback');wrap.replaceChildren();
   if(!rows.length)wrap.append(text('p','No feedback yet.','muted'));
   rows.forEach(f=>{const row=text('article','','staff-row');row.append(text('h3','Rating: '+f.rating+' / 5'),text('p',date(f.created_at),'muted'),text('p',f.message));wrap.append(row);});
 }
 const loaders={products,orders,feedback};
 async function tab(name){
   if(busy)return;busy=true;
   for(const button of document.querySelectorAll('[data-tab]')){const active=button.dataset.tab===name;button.classList.toggle('btn-secondary',!active);button.setAttribute('aria-pressed',String(active));}
   Object.keys(loaders).forEach(k=>$(k+'-panel').hidden=k!==name);
   notify('Loading '+name+'…');
   try{await loaders[name]();notify('Staff access granted.');}catch(e){console.error(e);notify('Could not load '+name+'. Check Supabase configuration.');}finally{busy=false;}
 }
 document.addEventListener('DOMContentLoaded',async()=>{
   try{
     if(!shop||!db)throw new Error('Database unavailable');
     const user=await shop.sessionReady;
     if(!user){location.replace('staff-login.html');return;}
     if(await request(db.rpc('is_shop_staff'))!==true){
       notify('Access denied. This page is for staff accounts only. ');
       const link=text('a','Go to Staff Login');link.href='staff-login.html';link.style.textDecoration='underline';status.append(link);return;
     }
   }catch(e){console.error(e);notify('Staff access could not be verified. Please check the database setup.');return;}
   $('staff-content').hidden=false;
   try{
     categories=await request(db.from('Categories').select('id,name').order('name'));
     const cat=$('product-category');cat.replaceChildren(new Option('Choose category',''));
     categories.forEach(c=>cat.append(new Option(c.name,String(c.id))));
   }catch(e){console.error(e);notify('Could not load categories.');}
   $('new-product').addEventListener('click',()=>edit(null));
   $('cancel-edit').addEventListener('click',clearEditor);
   $('product-form').addEventListener('submit',async e=>{
     e.preventDefault();const btn=e.target.querySelector('button[type=submit]');btn.disabled=true;
     try{
       const category=categories.find(c=>String(c.id)===$('product-category').value);
       const name=$('product-name').value.trim(),image=$('product-image').value.trim(),price=Number($('product-price').value);
       if(!name||!image||!category||!Number.isFinite(price)||price<0)throw new Error('Complete all required fields.');
       if(!/^https?:\/\//i.test(image)&&(!/^(?:images\/)?[\w./ -]+$/i.test(image)||image.includes('..')))throw new Error('Use an existing image path or an HTTPS URL.');
       const value={name,description:$('product-description').value.trim(),Price:price,category_id:category.id,image_url:image};
       if(editing===null)await request(db.from('Products').insert(value));
       else {const updated=await request(db.from('Products').update(value).eq('id',editing).select('id'));if(!updated?.length)throw new Error('Product not updated');}
       clearEditor();await products();notify('Product saved successfully.');
     }catch(err){console.error(err);notify('Could not save product: '+(err.message||'Database error'));}
     finally{btn.disabled=false;}
   });
   document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>tab(b.dataset.tab)));
   await tab('products');
 });
})();
