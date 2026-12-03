(function(){
  var REGIONS=["North America","Europe","Asia Pacific","Latin America","Middle East & Africa"];
  var PRODUCTS=["Platform","Analytics","Security","Support"];
  var MONTHS=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  var seed=42; function rnd(){seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296;}

  // Sample dataset: swap this block for an API call or CSV import in a real system.
  var DATA=[];
  var rBase=[420,330,280,120,90], pMul=[1,.7,.55,.35];
  [2025,2026].forEach(function(y,yi){
    for(var m=0;m<12;m++){
      REGIONS.forEach(function(r,ri){
        PRODUCTS.forEach(function(p,pi){
          var growth=1+(yi*12+m)*0.018, season=1+0.12*Math.sin((m/12)*Math.PI*2-1);
          var rev=Math.round(rBase[ri]*pMul[pi]*growth*season*(0.9+rnd()*0.2));
          DATA.push({y:y,m:m,r:r,p:p,rev:rev,orders:Math.round(rev/(2.2+pi*0.6)+rnd()*10)});
        });
      });
    }
  });

  var state={year:"all",product:"all",regions:REGIONS.slice(),sort:"rev",dir:-1};
  var charts={};
  var $=function(id){return document.getElementById(id)};
  var fmtK=function(v){return "$"+(v>=1000?(v/1000).toFixed(2)+"M":v.toLocaleString()+"K")};
  var num=function(v){return v.toLocaleString()};

  // Controls
  $("product").innerHTML='<option value="all">All products</option>'+PRODUCTS.map(function(p){return "<option>"+p+"</option>"}).join("");
  $("regions").innerHTML=REGIONS.map(function(r){return '<button class="chip" aria-pressed="true" data-r="'+r+'">'+r+'</button>'}).join("");
  $("year").onchange=function(e){state.year=e.target.value;render()};
  $("product").onchange=function(e){state.product=e.target.value;render()};
  $("regions").onclick=function(e){
    var b=e.target.closest(".chip"); if(!b) return;
    var r=b.dataset.r, i=state.regions.indexOf(r);
    if(i>-1) state.regions.splice(i,1); else state.regions.push(r);
    b.setAttribute("aria-pressed",i===-1); render();
  };
  $("reset").onclick=function(){
    state.year="all";state.product="all";state.regions=REGIONS.slice();
    $("year").value="all";$("product").value="all";
    document.querySelectorAll(".chip").forEach(function(c){c.setAttribute("aria-pressed","true")});
    render();
  };

  function filtered(){
    return DATA.filter(function(d){
      return (state.year==="all"||d.y==state.year)&&(state.product==="all"||d.p===state.product)&&state.regions.indexOf(d.r)>-1;
    });
  }
  function group(rows,key){
    var o={}; rows.forEach(function(d){var k=key(d);o[k]=o[k]||{rev:0,orders:0};o[k].rev+=d.rev;o[k].orders+=d.orders;}); return o;
  }
  function css(v){return getComputedStyle(document.documentElement).getPropertyValue(v).trim()}

  function render(){
    var rows=filtered();
    var tot=rows.reduce(function(a,d){a.rev+=d.rev;a.orders+=d.orders;return a},{rev:0,orders:0});
    var byMonth=group(rows,function(d){return d.y*100+d.m});
    var keys=Object.keys(byMonth).sort();
    var last=keys.length?byMonth[keys[keys.length-1]].rev:0, prev=keys.length>1?byMonth[keys[keys.length-2]].rev:0;
    var chg=prev?((last-prev)/prev*100):0;
    var aov=tot.orders?tot.rev*1000/tot.orders:0;
    var kp=[
      ["Total revenue",fmtK(tot.rev),""],
      ["Orders",num(tot.orders),""],
      ["Average order value","$"+Math.round(aov).toLocaleString(),""],
      ["Latest month",fmtK(last),prev?'<span class="d '+(chg>=0?"up":"down")+'">'+(chg>=0?"Up ":"Down ")+Math.abs(chg).toFixed(1)+'% on prior month</span>':""]
    ];
    $("kpis").innerHTML=kp.map(function(k){return '<div class="panel kpi"><div class="t">'+k[0]+'</div><div class="n">'+k[1]+'</div>'+k[2]+'</div>'}).join("");

    if(!rows.length){
      ["cLine","cDonut","cBar"].forEach(function(id){if(charts[id]){charts[id].destroy();delete charts[id]}});
      $("tbl").innerHTML='<div class="empty">No data for these filters. Select at least one region.</div>'; return;
    }
    var c1=css("--c1"),c2=css("--c2"),c3=css("--c3"),c4=css("--c4"),c5=css("--c5"),ink=css("--muted"),line=css("--line"),panel=css("--panel");
    Chart.defaults.font.family='"IBM Plex Sans",system-ui,sans-serif'; Chart.defaults.color=ink;
    var grid={color:line};

    draw("cLine",{type:"line",data:{labels:keys.map(function(k){return MONTHS[k%100]+" "+String(Math.floor(k/100)).slice(2)}),
      datasets:[{label:"Revenue ($K)",data:keys.map(function(k){return byMonth[k].rev}),borderColor:c1,backgroundColor:c1+"22",fill:true,tension:.3,pointRadius:2}]},
      options:{plugins:{legend:{display:false}},scales:{x:{grid:{display:false}},y:{grid:grid,ticks:{callback:function(v){return "$"+v+"K"}}}}}});

    var bp=group(rows,function(d){return d.p}), pk=PRODUCTS.filter(function(p){return bp[p]});
    draw("cDonut",{type:"doughnut",data:{labels:pk,datasets:[{data:pk.map(function(p){return bp[p].rev}),backgroundColor:[c1,c2,c3,c4],borderColor:panel,borderWidth:2}]},
      options:{cutout:"62%",plugins:{legend:{position:"bottom",labels:{boxWidth:12}}}}});

    var br=group(rows,function(d){return d.r}), rk=REGIONS.filter(function(r){return br[r]});
    draw("cBar",{type:"bar",data:{labels:rk,datasets:[{label:"Revenue ($K)",data:rk.map(function(r){return br[r].rev}),backgroundColor:[c1,c3,c2,c4,c5]}]},
      options:{indexAxis:"y",plugins:{legend:{display:false}},scales:{x:{grid:grid,ticks:{callback:function(v){return "$"+v+"K"}}},y:{grid:{display:false}}}}});

    // Table
    var data=rk.map(function(r){return {name:r,rev:br[r].rev,orders:br[r].orders,aov:br[r].rev*1000/br[r].orders,share:br[r].rev/tot.rev*100}});
    data.sort(function(a,b){var x=a[state.sort],y=b[state.sort];return (typeof x==="string"?x.localeCompare(y):x-y)*state.dir});
    var cols=[["name","Region"],["rev","Revenue"],["orders","Orders"],["aov","Avg order"],["share","Share"]];
    var mx=Math.max.apply(null,data.map(function(d){return d.share}));
    $("tbl").innerHTML='<table><thead><tr>'+cols.map(function(c){
      var s=state.sort===c[0]?(state.dir>0?"ascending":"descending"):"none";
      return '<th aria-sort="'+s+'"><button data-s="'+c[0]+'">'+c[1]+(state.sort===c[0]?(state.dir>0?" ▲":" ▼"):"")+'</button></th>'}).join("")+'</tr></thead><tbody>'+
      data.map(function(d){return '<tr><td>'+d.name+'</td><td>'+fmtK(d.rev)+'</td><td>'+num(d.orders)+'</td><td>$'+Math.round(d.aov).toLocaleString()+'</td><td>'+d.share.toFixed(1)+'%<span class="bar" style="width:'+(d.share/mx*48)+'px"></span></td></tr>'}).join("")+'</tbody></table>';
  }
  $("tbl").onclick=function(e){
    var b=e.target.closest("button[data-s]"); if(!b) return;
    var s=b.dataset.s; if(state.sort===s) state.dir*=-1; else {state.sort=s;state.dir=s==="name"?1:-1}
    render();
  };
  function draw(id,cfg){
    if(charts[id]) charts[id].destroy();
    cfg.options=cfg.options||{}; cfg.options.responsive=true; cfg.options.maintainAspectRatio=false;
    cfg.options.animation={duration:300};
    charts[id]=new Chart($(id),cfg);
  }
  if(window.matchMedia) window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",render);
  render();
})();
