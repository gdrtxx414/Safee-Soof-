// Sign Up
const signupForm = document.getElementById('signupForm');
if (signupForm) {
 signupForm.addEventListener('submit', async (e) => {
   e.preventDefault();
   const fullName = document.getElementById('fullName').value.trim();
   const email = document.getElementById('email').value.trim();
   const password = document.getElementById('password').value;
   const message = document.getElementById('message');
   message.textContent = 'Creating account...';
   const { data, error } = await db.auth.signUp({
     email,
     password,
     options: {
       data: {
         full_name: fullName
       }
     }
   });
   if (error) {
     message.textContent = error.message;
     return;
   }
   message.textContent = data.session
     ? 'Account created successfully!'
     : 'Account created. Please check your email to confirm it.';
 });
}
// Login
const loginForm = document.getElementById('loginForm');
if (loginForm) {
 loginForm.addEventListener('submit', async (e) => {
   e.preventDefault();
   const email = document.getElementById('email').value.trim();
   const password = document.getElementById('password').value;
   const message = document.getElementById('message');
   message.textContent = 'Logging in...';
   const { error } = await db.auth.signInWithPassword({
     email,
     password
   });
   if (error) {
     message.textContent = error.message;
     return;
   }
   window.location.href = '../index.html';
 });
}