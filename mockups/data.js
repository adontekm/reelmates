const T='https://image.tmdb.org/t/p/',P=(p,s='w500')=>T+s+p,B=p=>T+'original'+p;
const F=[
{t:'Dune: Part Three',d:'Dec 18',p:'/d43fvHQsIMa4kpyhKXw0haEJIvI.jpg',b:'/Ab0xvjvnZIbqKUItfX08jf1qH17.jpg'},
{t:'Avengers: Doomsday',d:'Dec 18',p:'/3DSrNTHvf7Kiaz6yCqx1665pm9T.jpg',b:'/s4v0UX1anfXm0UvloLsTTJ4v222.jpg'},
{t:'Werwulf',d:'Dec 25',p:'/imnkSt4PSQpxIuyiRpJCiLk3SZz.jpg',b:'/jmW9NkzbpI9vhyxJU2x644Nj7VU.jpg'},
{t:'Ray Gunn',d:'Dec 4',p:'/rpP29aOKpHy1FhX8OZQdUICEs2j.jpg',b:'/16Ofd22lSAlOxnKPffIuJiUrBm.jpg'},
{t:'Jumanji: Open World',d:'Dec 25',p:'/qGFuvcXqQdXS5ZNblDlVTOmK6mq.jpg',b:'/a8xudyesPoFALJ7l56MY27MJivu.jpg'},
{t:'Project Hail Mary',d:'Mar 20',p:'/kWZ7RkvFqxjgmSzveIF4NwOG9qW.jpg',b:'/x8b8YeTtLk7uLgUQmxJzpwEU2Ux.jpg'},
{t:'The Odyssey',d:'Jul 17',p:'/5rhTDKUhPYvpdQIijFIs5VoWsON.jpg',b:'/iDiTY1wA35YWzTmXLTtqaxtN6tc.jpg'},
{t:'Wildwood',d:'Oct 23',p:'/snFM00mpNAfUzUtkdEW0uDEvXA0.jpg',b:'/cf7cL3raEGYTGa3qT8LOas7QWgN.jpg'},
{t:'I Play Rocky',d:'Nov 6',p:'/dvIH9e3WyiyRwFaZF6D8k3FBJgp.jpg',b:'/1lnnjBCRLZzKRhQipK5zm61YkPe.jpg'},
{t:'Club Kid',d:'Nov 4',p:'/o1qMU0ZB5XDX8IXJFFu3AkhOqjh.jpg',b:'/4qs6r9Qg1OuwUcoapD1hsEx7MPz.jpg'}];
const R=[
{w:'Nina',f:0,s:5,x:'Saw it with six people and nobody spoke until we got to the car. See it on the biggest screen you can find.',l:24},
{w:'Marcus',f:5,s:4,x:'Finally caught up with this one. Laughed way more than I expected to.',l:11},
{w:'Tori',f:2,s:4,x:'Best crowd I’ve sat with all year. I slept with the lights on.',l:18},
{w:'Dev',f:3,s:5,x:'The kind of animation I wish we got every year.',l:9}];
const O=[
{f:0,day:'Sun',n:'27',m:'Dec',h:'7:00 PM',v:'Downtown Cinema',g:['Nina','Marcus','Tori','Dev','Jo'],c:8},
{f:1,day:'Tue',n:'29',m:'Dec',h:'6:30 PM',v:'Eastside 12',g:['Dev','Jo','Sam'],c:10},
{f:2,day:'Sat',n:'2',m:'Jan',h:'9:45 PM',v:'The Roxy',g:['Tori','Nina'],c:6}];
const st=n=>`<span class="st" aria-label="${n} out of 5 stars">${'★'.repeat(n)}<i>${'★'.repeat(5-n)}</i></span>`;
const av=w=>`<span class="av" data-w="${w[0]}" title="${w}">${w[0]}</span>`;
const like=l=>`<button class="like" aria-pressed="false" data-n="${l}">♡ ${l}</button>`;
document.addEventListener('click',e=>{const b=e.target.closest('.like');if(b){const on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);b.textContent=(on?'♥ ':'♡ ')+(+b.dataset.n+(on?1:0))}
const g=e.target.closest('[data-go]');if(g){const on=g.getAttribute('aria-pressed')!=='true';g.setAttribute('aria-pressed',on);g.textContent=on?"You're in ✓":g.dataset.go}});
const me=location.pathname.split('/').pop()[0];
document.body.insertAdjacentHTML('beforeend',`<nav class="sw" aria-label="Compare looks">${[['a','Big Screen'],['b','Poster Wall'],['c','Movie Night']].map(([k,n],i)=>`<a href="${k}.html" ${k===me?'aria-current="page"':''}>${i+1}<span> ${n}</span></a>`).join('')}</nav><nav class="tabs" aria-label="Main">${['Home','Search','Outings','Groups','You'].map((x,i)=>`<button ${i?'':'aria-current="page"'}>${x}</button>`).join('')}</nav>`);
