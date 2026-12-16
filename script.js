const $ = id => document.getElementById(id);
const PAGE_SIZE = 12;

let works = [], visible = [], current = 0;
let page = Number(new URLSearchParams(location.search).get('page')) || 1;

const viewer = $('viewer');

function render() {
  const q = $('search').value.trim().toLowerCase(), tag = $('tag').value;
  
  visible = works.filter(w => (!tag || (w.tags || []).includes(tag)) && [w.title, w.date, w.description, ...(w.tags || [])].join(' ').toLowerCase().includes(q));
    
  visible.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));

  page = Math.max(1, Math.min(Math.floor(page), totalPages));

  const start = (page - 1) * PAGE_SIZE;
  const pageWorks = visible.slice(start, start + PAGE_SIZE);

  $('gallery').replaceChildren();


  pageWorks.forEach((w, i) => {
    const button = document.createElement('button'); 
    button.className='work';

    const img = document.createElement('img'); 
    img.src = w.thumb || w.image;
    img.alt = w.alt || w.title || 'Artwork'; 
    img.loading = 'lazy';

    const meta = document.createElement('span'); 
    meta.className = 'meta';

    const title = document.createElement('span'); 
    title.textContent = w.title || 'UNTITLED';

    const date = document.createElement('small'); 
    date.textContent = w.date || '';

    meta.append(title,date); 
    button.append(img,meta); 
    button.addEventListener('click', () => {
        current= start + i ;
        show();
        viewer.showModal();
      }
    ); 
    $('gallery').append(button);
  });

  // $('count').textContent = `${visible.length} / ${works.length} WORKS`;
  $('count').textContent = `${start+1} - ${Math.min(start + PAGE_SIZE, visible.length)} OF ${visible.length} WORKS`;


  $('status').textContent = visible.length?'': 'No works found.';

  renderPagination(totalPages);
}

function renderPagination(totalPages) {
    const nav = $('pagination');
    nav.replaceChildren();

    function addButton(label, target, disabled = false, active = false) {
        const btn = document.createElement('button');
        btn.textContent = label;
        btn.disabled = disabled;

        if (active) {
            btn.classList.add('active');
            btn.setAttribute('aria-current', 'page');
        }

        btn.onclick = () => {
            page = target;
            render();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        };

        nav.append(btn);
    }

    const url = new URL(window.location.href);
    url.searchParams.set('page', page);
    history.replaceState(null, '', url);

    if (totalPages <= 1) return;

    addButton('Prev', page - 1, page === 1);

    for (let i = 1; i <= totalPages; i++) {
        addButton(i, i, false, i === page);
    }

    addButton('Next', page + 1, page === totalPages);
}

function show(){
  const w=visible[current];

  if (!w) return;

  const img = $('full')

  // display thumbnail while loading full res img
  img.src = w.thumb || w.image;
  img.alt =w.alt || w.title || 'Artwork';
  
  const fullRes = new Image();

  fullRes.onload = () => {
    // make sure still on this image
    if (visible[current] === w) {
      img.src = fullRes.src;
    }
  };

  fullRes.src = w.image;

  // $('full').src = w.image;
  // $('full').alt=w.alt || w.title || 'Artwork';
  $('title').textContent = w.title || 'UNTITLED';
  $('details').textContent = [w.date,...(w.tags || [])].filter(Boolean).join(' / ');
  $('description').innerHTML = w.description || '';
  $('prev').disabled=visible.length<2;
  $('next').disabled=visible.length<2;
}

function move(n){
  if (visible.length) {
    current= (current + n +visible.length ) % visible.length;
    show();
  }
}

$('close').onclick=()=>viewer.close();
$('prev').onclick=()=>move(-1);
$('next').onclick=()=>move(1);

viewer.addEventListener('click', e => {
    if(e.target === viewer) viewer.close();
  }
);
viewer.addEventListener(
  'keydown',e=>{
    if (e.key==='ArrowLeft') move(-1);
    if (e.key==='ArrowRight') move(1);
  }
);
$('search').addEventListener('input', () => {
    page = 1;
    render();
});

$('tag').addEventListener('change', () => {
    page = 1;
    render();
});

(async()=>{
    try{
      const r = await fetch('./artworks.json');

      if(!r.ok) throw Error(r.status);
      works = await r.json();

      if(!Array.isArray(works)) throw Error('Expected an array');

      const tags=[...new Set(works.flatMap(w=>w.tags || []))].sort();
      for (const tag of tags) {
        const opt=document.createElement('option');
        opt.value=tag;opt.textContent=tag;
        $('tag').append(opt);
      }

      render();
    }
    
    catch(e){
      $('status').textContent='Could not load artworks.json. Check the JSON syntax and serve this folder over HTTP.';
      console.error(e);
    }
  }
)
();
