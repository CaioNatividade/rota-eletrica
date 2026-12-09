const byId = id => document.getElementById(id);
const money = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0});
const number = new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1});
const defaults = {type:'Todos',budget:'99999',distance:'0',weight:'0',removable:'all'};
const params = new URLSearchParams(location.search);
let type = ['Todos','Bike elétrica','Patinete elétrico'].includes(params.get('type')) ? params.get('type') : defaults.type;
for (const id of ['budget','distance','weight','removable']) {
  const value = params.get(id);
  if ([...byId(id).options].some(option => option.value === value)) byId(id).value = value;
}
function updateButtons() {
  byId('types').querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.type === type)));
}
function syncURL() {
  const url = new URL(location.href);
  for (const id of ['type','budget','distance','weight','removable']) {
    const value = id === 'type' ? type : byId(id).value;
    if (value === defaults[id]) url.searchParams.delete(id); else url.searchParams.set(id,value);
  }
  history.replaceState(null,'',url);
}
function renderCatalog() {
  const budget = Number(byId('budget').value);
  const distance = Number(byId('distance').value);
  const weight = Number(byId('weight').value);
  const removable = byId('removable').value;
  const items = products.filter(product => (type === 'Todos' || product.type === type)
    && product.price <= budget && (!distance || (product.range !== null && product.range >= distance))
    && (!weight || (product.weight !== null && product.weight <= weight))
    && (removable !== 'yes' || product.removable === true));
  items.sort((a, b) => Number(Boolean(b.imageUrl)) - Number(Boolean(a.imageUrl)));
  byId('count').textContent = items.length === 1 ? '1 opção' : items.length + ' opções';
  byId('catalog').innerHTML = items.map(product => {
    const url = product.url;
    const reason = [distance ? 'até ' + product.autonomy + ' de autonomia declarada' : '',budget < 99999 ? 'dentro do orçamento' : '',weight ? product.weight + ' kg' : '',removable === 'yes' ? 'bateria removível' : ''].filter(Boolean);
    const battery = product.voltage && product.capacity ? '<details class="product-details"><summary>Entenda a bateria</summary><p>' + product.voltage + ' V × ' + product.capacity.toLocaleString('pt-BR') + ' Ah = ' + product.energy + ' nominais, conforme a pesquisa. Confira a quantidade de baterias e a versão no anúncio.</p></details>' : '';
    const photo = product.imageUrl ? '<div class="product-photo"><img src="' + product.imageUrl + '" alt="Imagem do modelo ' + product.name + '" loading="lazy" referrerpolicy="no-referrer" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span hidden>Imagem indisponível</span></div><a class="image-credit" href="' + product.imageSource + '" target="_blank" rel="noopener">Imagem: ' + product.imageCredit + ' ↗</a>' : '<div class="product-photo missing"><span>Imagem do modelo indisponível</span></div>';
    return '<article class="product">' + photo + '<div class="product-body"><p class="eyebrow">Bike elétrica · dados da pesquisa</p><h3>' + product.name + '</h3>'
      + '<p class="specs"><span>Autonomia declarada: <strong>' + product.autonomy + '</strong></span><span>Motor: ' + product.motor + '</span><span>Bateria: ' + product.voltage + ' V / ' + product.capacity.toLocaleString('pt-BR') + ' Ah</span><span>Velocidade declarada: ' + product.speed + '</span><span>Peso / carga: ' + product.weightload + '</span></p>'
      + battery + '<details class="product-details"><summary>Mais especificações</summary><p>Rodas: ' + product.wheels + '<br>Freios: ' + product.brakes + '<br>Suspensão: ' + product.suspension + '</p></details>'
      + (reason.length ? '<p class="match">Selecionado por: ' + reason.join(' · ') + '.</p>' : '')
      + '<p class="price">' + money.format(product.price) + ' <small>valor informado</small></p><p class="price-note">Preço sujeito a alteração. Confira na loja.</p><a class="button" href="' + url
      + '" target="_blank" rel="noopener">Ver anúncio no Mercado Livre <span>↗</span></a></div></article>';
  }).join('') || '<div class="empty"><p>Nenhuma opção atende a todos os filtros. Produtos sem peso informado também ficam fora do filtro de peso.</p><button id="empty-clear" type="button">Limpar filtros</button></div>';
  const emptyClear = byId('empty-clear');
  if (emptyClear) emptyClear.addEventListener('click',clearFilters);
  updateButtons();
}
function clearFilters() {
  type = defaults.type;
  for (const id of ['budget','distance','weight','removable']) byId(id).value = defaults[id];
  syncURL();
  renderCatalog();
}
byId('clear').addEventListener('click',clearFilters);
byId('types').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  type = button.dataset.type;
  syncURL();
  renderCatalog();
});
for (const id of ['budget','distance','weight','removable']) byId(id).addEventListener('change',()=>{syncURL();renderCatalog();});
function renderBattery() {
  const voltage = Number(byId('voltage').value);
  const capacity = Number(byId('capacity').value);
  const consumption = Number(byId('consumption').value);
  const energy = voltage * capacity;
  byId('voltageText').textContent = voltage + ' V';
  byId('capacityText').textContent = capacity + ' Ah';
  byId('consumptionText').textContent = consumption + ' Wh/km';
  byId('charge').style.width = (energy / 2160 * 100) + '%';
  byId('energy').textContent = number.format(energy) + ' Wh nominais';
  byId('range').textContent = voltage + ' V × ' + capacity + ' Ah = ' + number.format(energy)
    + ' Wh nominais. Usando 85% dessa energia e consumo de ' + consumption
    + ' Wh/km, o resultado é aproximadamente ' + number.format(energy * .85 / consumption) + ' km.';
}
for (const id of ['voltage','capacity','consumption']) byId(id).addEventListener('input',renderBattery);
renderCatalog();
renderBattery();
