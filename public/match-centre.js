// Browser-only calendar helpers use local civil dates, never UTC day slicing.
(function(root){
 function localDay(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
 function shiftDay(value,days){const [y,m,d]=value.split('-').map(Number);return localDay(new Date(y,m-1,d+days,12));}
 function dayBounds(value){const [y,m,d]=value.split('-').map(Number);return {start:new Date(y,m-1,d).getTime(),end:new Date(y,m-1,d+1).getTime()};}
 function requestGate(){let epoch=0;return {next:()=>++epoch,current:id=>id===epoch,cancel:()=>++epoch};}
 root.PaperBetMatchCentre={localDay,shiftDay,dayBounds,requestGate};
})(globalThis);
