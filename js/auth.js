(() => {
  'use strict';
  const db=window.db, q=id=>document.getElementById(id);
  const message=q('message');
  const redirect=new URLSearchParams(location.search).get('redirect');
  function destination() {
    if(redirect) {
      try {const target=new URL(redirect,location.origin);if(target.origin===location.origin && /^https?:$/.test(target.protocol))return target.href;}catch{}
    }
    return '../index.html';
  }
  for (const link of document.querySelectorAll('[data-auth-link]')) {
    if(redirect){const href=new URL(link.href);href.searchParams.set('redirect',redirect);link.href=href.href;}
  }
  function bind(id,handler) {
    const form=q(id);if(!form)return;
    form.addEventListener('submit',async e=>{
      e.preventDefault();const button=form.querySelector('button[type=submit]');button.disabled=true;
      try {if(!db)throw new Error('Unable to connect to Supabase. Check your internet connection.');await handler();}
      catch(error){message.textContent=error.message||'Something went wrong. Please try again.';}
      finally{button.disabled=false;}
    });
  }
  bind('signupForm',async()=>{
    message.textContent='Creating account…';
    const confirmationUrl=new URL('login.html',location.href);
    if(redirect)confirmationUrl.searchParams.set('redirect',redirect);
    const {data,error}=await db.auth.signUp({email:q('email').value.trim(),password:q('password').value,options:{data:{full_name:q('fullName').value.trim()},emailRedirectTo:confirmationUrl.href}});
    if(error)throw error;
    if(data.session)location.href=destination();
    else message.textContent='Account created. Check your email to confirm your account, then log in.';
  });
  bind('loginForm',async()=>{
    message.textContent='Logging in…';
    const {error}=await db.auth.signInWithPassword({email:q('email').value.trim(),password:q('password').value});
    if(error)throw error;
    const role=await db.rpc('is_shop_staff');
    if(role.error||role.data===true){
      await db.auth.signOut({scope:'local'});
      if(role.error)throw new Error('Could not verify account type. Please try again.');
      throw new Error('This is a staff account. Please use the Staff Login page.');
    }
    location.href=destination();
  });
  bind('forgotForm',async()=>{
    message.textContent='Sending reset link…';
    const {error}=await db.auth.resetPasswordForEmail(q('email').value.trim(),{redirectTo:new URL('reset-password.html',location.href).href});
    if(error)throw error;
    message.textContent='If an account exists for that email, check your inbox and spam folder for the reset link.';
  });
  const reset=q('resetForm');
  if(reset) {
    const params=new URLSearchParams(location.hash.slice(1)),query=new URLSearchParams(location.search);
    let recoveryReady=false;
    const button=reset.querySelector('button[type=submit]');button.disabled=true;
    if(db){
      db.auth.onAuthStateChange((event,session)=>{
        if(event==='PASSWORD_RECOVERY'&&session){recoveryReady=true;button.disabled=false;message.textContent='Enter your new password.';}
      });
      window.Shop.sessionReady.then(user=>{
        if(user&&(params.get('type')==='recovery'||query.has('code'))){recoveryReady=true;button.disabled=false;message.textContent='Enter your new password.';}
        else if(!recoveryReady)message.textContent='Open the password reset link from your email. If it expired, request a new link.';
      }).catch(e=>{message.textContent=e.message;});
    }else message.textContent='Unable to connect to Supabase.';
    bind('resetForm',async()=>{
      if(!recoveryReady)throw new Error('Please open a valid password reset link.');
      if(q('password').value!==q('confirmPassword').value)throw new Error('Passwords do not match.');
      const {error}=await db.auth.updateUser({password:q('password').value});if(error)throw error;
      await db.auth.signOut();
      message.textContent='Password updated successfully. You can now log in.';
      reset.querySelectorAll('input').forEach(input=>input.disabled=true);
    });
  }
})();
