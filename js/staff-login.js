(() => {
  'use strict';
  const db=window.db;
  const form=document.getElementById('staff-login-form');
  const message=document.getElementById('message');
  if(!form)return;
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    const button=form.querySelector('button[type=submit]');
    button.disabled=true;message.textContent='Checking staff account…';
    try{
      if(!db)throw new Error('Unable to connect. Please check your internet connection.');
      const {error}=await db.auth.signInWithPassword({
        email:document.getElementById('email').value.trim(),
        password:document.getElementById('password').value
      });
      if(error)throw error;
      const role=await db.rpc('is_shop_staff');
      if(role.error||role.data!==true){
        await db.auth.signOut({scope:'local'});
        throw new Error(role.error?'Could not verify staff access. Please try again.':'Access denied. This is not an authorized staff account.');
      }
      location.replace('staff.html');
    }catch(error){message.textContent=error.message||'Login failed. Please try again.';}
    finally{button.disabled=false;}
  });
})();
