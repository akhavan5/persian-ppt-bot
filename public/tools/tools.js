/* ابزارها رایگان‌اند، در مرورگر اجرا می‌شوند و ورود نمی‌خواهند (برای سئو و سرعت). قفل ورود فقط برای صفحه‌هایی فعال است که روی .maker صفت data-login داشته باشند؛ صفت حذف شده است.
   (توضیح قدیمی) مثل دکمه‌ی «ساخت» صفحه‌ی اصلی، اجرا ورود می‌خواست.
   مهمان دکمه را بزند ← /?login=tool&next=<همین ابزار> ← بعد از ورود برمی‌گردد (index.html: toolNextGo).
   خود صفحه و محتوا برای همه (و گوگل) باز است. قفل سمت مرورگر است، نه سد امنیتی. */
(function(){
  var chip=document.getElementById("creditChip"), box=document.querySelector(".maker[data-login]");
  var go="/?login=tool&next="+encodeURIComponent(location.pathname.replace(/\/+$/,""));
  var G=window.ToolGate={me:null,done:false,
    cost:function(){var m=document.querySelector("[data-tool]");return m?Number(m.getAttribute("data-credit")||0):0;},
    // ابزارهای پولی بعدی: window.ToolGate.need(cost)
    need:function(cost){
      cost=cost==null?G.cost():cost; var me=G.me, c=(me&&me.credit)||{};
      if(!me||!me.user) return gate('برای استفاده وارد شو؛ ثبت‌نام ۱ ارائه‌ی رایگان هم دارد. <a class="btn sm" href="'+go+'">ورود / ثبت‌نام</a>');
      if(!cost||c.unlimited||c.total>=cost) return true;
      return gate('اعتبار کافی نیست ('+cost+' اعتبار). <a class="btn sm" href="/#pricing">افزایش اعتبار</a>');
    }};
  function gate(html){
    var b=document.querySelector(".maker"); if(!b) return false;
    var g=b.querySelector(".gate"); if(!g){g=document.createElement("div");g.className="gate";g.setAttribute("role","status");b.appendChild(g);}
    g.innerHTML=html; return false;
  }
  // ابزارهای PDF: فایل‌ها هرگز در sessionStorage نمی‌مانند (input[type=file] رد می‌شود)؛ دکمه‌ی انتخاب فایل با data-noresume بعد از ورود خودکار کلیک نمی‌شود.
  // متن و گزینه‌های مهمان تا بعد از ورود می‌ماند (sessionStorage همین تب) و دکمه‌ای که زده بود بعد از برگشت خودکار اجرا می‌شود
  var DK="toolDraft:"+(box&&box.getAttribute("data-tool"));
  function save(t){try{var d={f:{},b:t&&t.id||""};box.querySelectorAll("input,textarea,select").forEach(function(x){if(x.id&&!x.readOnly&&x.type!=="file")d.f[x.id]=x.type==="checkbox"?x.checked:x.value;});sessionStorage.setItem(DK,JSON.stringify(d));}catch(e){}}
  function restore(){
    var d=null;try{d=JSON.parse(sessionStorage.getItem(DK)||"null");sessionStorage.removeItem(DK);}catch(e){}
    if(!d||!d.f) return;
    Object.keys(d.f).forEach(function(id){var x=document.getElementById(id);if(!x||!box.contains(x)||x.type==="file")return;if(x.type==="checkbox")x.checked=!!d.f[id];else x.value=d.f[id];});
    var live=box.hasAttribute("data-live"),t=box.querySelector("textarea:not([readonly])");
    if(live&&t) t.dispatchEvent(new Event("input",{bubbles:true}));
    else{var b=d.b&&d.b!=="copy"&&document.getElementById(d.b);if(b&&b.tagName==="BUTTON"&&!b.hasAttribute("data-noresume"))b.click();}
  }
  if(box){
    var guard=function(e){
      var t=e.target, ok=e.type==="input"||(t.closest&&(t=t.closest("button"))&&box.contains(t)&&!t.hasAttribute("data-nogate"));
      if(!ok||(G.me&&G.me.user)) return;
      e.stopImmediatePropagation(); e.preventDefault();
      // هنوز پاسخ /api/me نیامده: صبر کن؛ اگر وارد بود همان کنش را دوباره اجرا کن، وگرنه قفل
      if(!G.done){ready.then(function(){if(G.me&&G.me.user){if(e.type==="input")t.dispatchEvent(new Event("input",{bubbles:true}));else t.click();}else{save(t);G.need(0);}});return;}
      save(t); G.need(0);
    };
    box.addEventListener("click",guard,true);
    if(box.hasAttribute("data-live")) box.addEventListener("input",guard,true);
  }
  function fa(n){return String(n).replace(/\d/g,function(d){return "۰۱۲۳۴۵۶۷۸۹"[d];});}
  // صفحه‌های ابزار مثل بقیه‌ی صفحه‌های سئو چیپ ورود و درخواست /api/me ندارند (سرعت)؛ فقط اگر قفل یا چیپ برگردد فعال می‌شود
  if(!box&&!chip) return;
  var ready=fetch("/api/me",{credentials:"same-origin"}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;}).then(function(j){
    G.me=j; G.done=true; var g=box&&box.querySelector(".gate"); if(j&&j.user&&g) g.remove();
    if(box&&j&&j.user) restore();
    if(!chip) return; chip.hidden=false;
    if(j&&j.user){var c=j.credit||{};chip.textContent=(j.plan?"👑 ":"💳 ")+(c.unlimited?"اعتبار نامحدود":"اعتبار: "+fa(c.total));}
    else chip.innerHTML='<a href="'+go+'" style="text-decoration:none;color:inherit">ورود / ثبت‌نام</a>';
  });
})();
