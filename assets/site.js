/* Jax Media — shared behaviour */
(function(){
  'use strict';
  var reduce=window.matchMedia('(prefers-reduced-motion:reduce)').matches;
  function $(id){return document.getElementById(id);}

  /* 3D J (intro + hero): stacked layers of the logo */
  function buildJ3D(hostId){
    var host=$(hostId); if(!host) return;
    for(var i=0;i<22;i++){
      var im=document.createElement('img'); im.src='/assets/logo-j.png'; im.alt='';
      im.style.transform='translateZ('+((i-10.5)*1.15).toFixed(2)+'px)';
      im.style.filter=(i===0||i===21)?'drop-shadow(0 0 20px rgba(36,86,230,.85)) saturate(1.35) brightness(1.04)':'brightness(.45) saturate(1.4)';
      host.appendChild(im);
    }
  }
  buildJ3D('heroJ3d');

  /* intro: short, and only on the first homepage view of a visit */
  var intro=$('intro');
  if(intro){
    var seen=false; try{seen=sessionStorage.getItem('jm-intro')==='1'; sessionStorage.setItem('jm-intro','1');}catch(e){}
    if(seen||reduce||location.hash||location.search){ intro.classList.add('gone'); }
    else { buildJ3D('j3d'); setTimeout(function(){intro.classList.add('gone');},2500); }
  }

  /* nav + mobile menu */
  var nav=$('nav'), toggle=$('navToggle'), menu=$('mobileMenu');
  function onScroll(){nav.classList.toggle('scrolled',window.scrollY>20);}
  window.addEventListener('scroll',onScroll,{passive:true}); onScroll();
  function setMenu(open){menu.classList.toggle('open',open);toggle.classList.toggle('open',open);toggle.setAttribute('aria-expanded',open?'true':'false');}
  toggle.addEventListener('click',function(){setMenu(!menu.classList.contains('open'));});
  menu.querySelectorAll('a').forEach(function(a){a.addEventListener('click',function(){setMenu(false);});});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&menu.classList.contains('open')){setMenu(false);toggle.focus();}});

  var y=$('year'); if(y) y.textContent=new Date().getFullYear();

  /* reveal on scroll */
  var revs=document.querySelectorAll('.reveal');
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}});},{threshold:0.08,rootMargin:'0px 0px -5% 0px'});
    revs.forEach(function(r){io.observe(r);});
  } else { revs.forEach(function(r){r.classList.add('in');}); }

  /* FAQ accordion */
  document.querySelectorAll('.faq-q').forEach(function(q){
    q.setAttribute('aria-expanded','false');
    q.addEventListener('click',function(){
      var faq=q.closest('.faq'), ans=faq.querySelector('.faq-a'), isOpen=faq.classList.contains('open');
      document.querySelectorAll('.faq.open').forEach(function(o){o.classList.remove('open');o.querySelector('.faq-a').style.maxHeight='0px';o.querySelector('.faq-q').setAttribute('aria-expanded','false');});
      if(!isOpen){faq.classList.add('open');ans.style.maxHeight=ans.scrollHeight+'px';q.setAttribute('aria-expanded','true');}
    });
  });

  /* portfolio: on-page demo viewer */
  (function(){
    var modal=$('demoModal'); if(!modal) return;
    var frame=$('demoFrame'), title=$('demoTitle'), ext=$('demoExt'), closeBtn=$('demoClose'), last=null;
    function open(a){last=a;title.textContent=a.getAttribute('data-demo')||'Demo';ext.href=a.href;frame.src=a.href;modal.classList.add('open');modal.setAttribute('aria-hidden','false');document.body.classList.add('demo-open');closeBtn.focus();}
    function close(){modal.classList.remove('open');modal.setAttribute('aria-hidden','true');document.body.classList.remove('demo-open');frame.removeAttribute('src');if(last)last.focus();}
    document.querySelectorAll('a[data-demo]').forEach(function(a){a.addEventListener('click',function(e){if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1)return;e.preventDefault();open(a);});});
    closeBtn.addEventListener('click',close);
    modal.addEventListener('click',function(e){if(e.target===modal)close();});
    document.addEventListener('keydown',function(e){
      if(!modal.classList.contains('open'))return;
      if(e.key==='Escape')close();
      else if(e.key==='Tab'){var f=[closeBtn,ext],i=f.indexOf(document.activeElement);e.preventDefault();f[(i+(e.shiftKey?-1:1)+f.length)%f.length].focus();}
    });
  })();

  /* enquiry form */
  (function(){
    var form=$('enquiryForm'); if(!form) return;
    var fallback=$('formFallback'), success=$('formSuccess'), btn=$('formSubmit'), loadedAt=Date.now();
    var f={name:$('f-name'),business:$('f-business'),email:$('f-email'),phone:$('f-phone'),service:$('f-service'),budget:$('f-budget'),message:$('f-message'),consent:$('f-consent'),company2:$('f-company2')};
    var SERVICES={'web-design':'Web Design','redesign':'Website Redesign','ai-automation':'AI Automation','ai-receptionist':'AI Receptionist','lead-generation':'Lead Generation','digital-growth':'Digital Growth','other':'Other'};
    var wanted=new URLSearchParams(location.search).get('service');
    if(wanted&&SERVICES[wanted]) f.service.value=SERVICES[wanted];

    function setErr(el,bad){var box=el.closest('.field');box.classList.toggle('invalid',bad);el.classList.toggle('err',bad);el.setAttribute('aria-invalid',bad?'true':'false');}
    function values(){return {name:f.name.value.trim(),business:f.business.value.trim(),email:f.email.value.trim(),phone:f.phone.value.trim(),service:f.service.value,budget:f.budget.value.trim(),message:f.message.value.trim(),needsConsent:!!f.consent,consent:f.consent?f.consent.checked:false,company2:f.company2.value,elapsed:Date.now()-loadedAt,page:location.pathname};}
    function validate(v){
      var ok=true, d=v.phone.replace(/\D/g,'');
      function chk(el,good){setErr(el,!good);if(!good)ok=false;}
      chk(f.name,v.name.length>=2);
      chk(f.business,v.business.length>=2);
      chk(f.email,/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email));
      chk(f.phone,d.length>=7&&d.length<=15);
      chk(f.service,!!v.service);
      chk(f.message,v.message.length>=3);
      if(f.consent) chk(f.consent,v.consent);
      return ok;
    }
    ['name','business','email','phone','service','message','consent'].forEach(function(k){var el=f[k];if(el)el.addEventListener(el.type==='checkbox'||el.tagName==='SELECT'?'change':'input',function(){if(el.closest('.field').classList.contains('invalid'))setErr(el,false);});});

    function mailto(v){
      var body='Name: '+v.name+'\nBusiness: '+v.business+'\nEmail: '+v.email+'\nPhone: '+v.phone+'\nService: '+v.service+'\nBudget: '+(v.budget||'-')+'\n\n'+v.message;
      return 'mailto:Jaxaimedia1@gmail.com?subject='+encodeURIComponent('Website enquiry from '+v.business)+'&body='+encodeURIComponent(body);
    }
    function showFallback(v,text,offer){
      fallback.innerHTML='';
      var p=document.createElement('div');p.textContent=text;fallback.appendChild(p);
      if(offer){
        var acts=document.createElement('div');acts.className='acts';
        var m=document.createElement('a');m.className='btn btn-primary';m.href=mailto(v);m.textContent='Send by email';acts.appendChild(m);
        var w=document.createElement('a');w.className='btn btn-ghost';w.href='https://wa.me/18027709492';w.target='_blank';w.rel='noopener';w.textContent='Message on WhatsApp';acts.appendChild(w);
        fallback.appendChild(acts);
      }
      fallback.classList.add('show');
    }
    var NOT_SENT='Your message has not been sent yet. Send it from your email app, or message us on WhatsApp.';
    form.addEventListener('submit',function(e){
      e.preventDefault();fallback.classList.remove('show');
      var v=values();
      if(!validate(v)){var first=form.querySelector('.field.invalid input,.field.invalid select,.field.invalid textarea');if(first)first.focus();return;}
      var label=btn.firstChild.textContent;btn.disabled=true;btn.firstChild.textContent='Sending… ';
      function done(){btn.disabled=false;btn.firstChild.textContent=label;}
      var ctrl=('AbortController' in window)?new AbortController():null,t=setTimeout(function(){if(ctrl)ctrl.abort();},12000);
      fetch('/api/enquiry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(v),signal:ctrl?ctrl.signal:undefined})
        .then(function(r){return r.json().catch(function(){return {};}).then(function(j){return {ok:r.ok&&j.ok===true,status:r.status,j:j};});})
        .then(function(res){
          clearTimeout(t);done();
          if(res.ok){form.style.display='none';success.classList.add('show');success.focus();return;}
          if(res.status===400&&res.j.fields){res.j.fields.forEach(function(k){if(f[k])setErr(f[k],true);});showFallback(v,'Please check the highlighted fields.',false);return;}
          showFallback(v,NOT_SENT,true);
        })
        .catch(function(){clearTimeout(t);done();showFallback(v,NOT_SENT,true);});
    });
  })();

  /* hero parallax */
  if(!reduce){
    var px=document.querySelectorAll('[data-parallax]');
    if(px.length) window.addEventListener('scroll',function(){var s=window.scrollY;px.forEach(function(el){el.style.transform='translateY('+(s*parseFloat(el.getAttribute('data-parallax')))+'px)';});},{passive:true});
  }
})();
