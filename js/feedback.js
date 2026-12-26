(() => {
  const form=document.getElementById('feedbackForm'),message=document.getElementById('message'),button=form.querySelector('button');
  form.addEventListener('submit',async e=>{
    e.preventDefault();button.disabled=true;
    try{
      if(!(await window.Shop.requireLogin()))return;
      const {data,error:sessionError}=await window.db.auth.getSession();if(sessionError)throw sessionError;
      const feedback=document.getElementById('feedback').value.trim();
      if(!feedback)throw new Error('Please enter your feedback.');
      message.textContent='Submitting feedback…';
      const {error}=await window.db.from('feedback').insert({user_id:data.session.user.id,rating:Number(document.getElementById('rating').value),message:feedback});
      if(error)throw error;
      form.reset();message.textContent='Thank you! Your feedback has been saved.';
    }catch(error){console.error(error);message.textContent='Could not save feedback. Please try again later.';}
    finally{button.disabled=false;}
  });
})();
