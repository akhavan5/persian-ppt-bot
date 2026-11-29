/* اتصال ابزارها به حساب کاربری: خواندن اعتبار از /api/me (کوکی نشست همان‌دامنه).
   ابزارهای پولی بعدی با window.ToolGate.need(cost) قفل می‌شوند؛ ابزارهای فعلی رایگان‌اند و به آن نیازی ندارند. */
(function(){
  var chip=document.getElementById("creditChip");
  var G=window.ToolGate={me:null,ready:null,
    cost:function(){var m=document.querySelector("[data-tool]");return m?Number(m.getAttribute("data-credit")||0):0;},
    // true اگر اجازه‌ی اجرا هست؛ وگرنه پیام ورود/شارژ را زیر ابزار نشان می‌دهد
    need:function(cost){
      cost=cost==null?G.cost():cost; if(!cost) return true;
      var me=G.me, box=document.querySelector(".maker"), g=box&&box.querySelector(".gate");
      if(!g&&box){g=document.createElement("div");g.className="gate";box.appendChild(g);}
      if(!me||!me.user){ if(g) g.innerHTML='برای استفاده از این ابزار وارد شو؛ ثبت‌نام یک ارائه‌ی رایگان هم دارد. <a class="btn sm" href="/?next='+encodeURIComponent(location.pathname)+'">ورود / ثبت‌نام</a>'; return false; }
      var c=me.credit||{}; if(c.unlimited||c.total>=cost){ if(g) g.remove(); return true; }
      if(g) g.innerHTML='اعتبار کافی نیست (این ابزار '+cost+' اعتبار می‌خواهد). <a class="btn sm" href="/#pricing">افزایش اعتبار</a>'; return false;
    }};
  function fa(n){return String(n).replace(/\d/g,function(d){return "۰۱۲۳۴۵۶۷۸۹"[d];});}
  G.ready=fetch("/api/me",{credentials:"same-origin"}).then(function(r){return r.ok?r.json():null;}).then(function(j){
    G.me=j; if(!chip) return;
    chip.hidden=false;
    if(j&&j.user){var c=j.credit||{};chip.textContent=(j.plan?"👑 ":"💳 ")+(c.unlimited?"اعتبار نامحدود":"اعتبار: "+fa(c.total));}
    else {chip.innerHTML='<a href="/" style="text-decoration:none;color:inherit">ورود / ثبت‌نام</a>';}
  }).catch(function(){});
})();
