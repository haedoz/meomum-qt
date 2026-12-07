const periods = [
  ['기원전 332년', '알렉산더와 헬라 문화', '알렉산더가 이 지역을 정복한 뒤, 그리스어와 헬라 문화가 동부 지중해에 널리 퍼졌어요. 여러 언어와 문화가 공존하는 환경이 형성됐습니다.'],
  ['기원전 3세기', '프톨레마이오스 왕조와 칠십인역', '유다는 이집트의 프톨레마이오스 왕조 지배 아래 있었어요. 이 무렵 알렉산드리아에서는 모세오경이 그리스어로 번역됐습니다. 이후 다른 성경 책들의 번역도 더해졌어요.'],
  ['기원전 198년 무렵', '셀레우코스 왕조와 성전 갈등', '유다의 지배권이 셀레우코스 왕조로 넘어갔어요. 후대의 안티오코스 4세 치하에서 유대교 관습과 성전 예배가 탄압받으면서 저항이 일어났습니다.'],
  ['기원전 167–63년', '마카비 항쟁과 하스몬 왕조', '마카비 항쟁 중 유다 마카비와 그 동료들은 기원전 164년 예루살렘 성전을 다시 봉헌했어요. 이 사건을 기념하는 절기가 하누카입니다. 이후 하스몬 가문이 유다를 다스렸어요.'],
  ['기원전 63년 이후', '로마의 개입과 헤롯', '로마 장군 폼페이우스가 예루살렘을 점령하면서 유다는 로마의 영향권에 들어갔어요. 이후 로마의 지원을 받은 헤롯이 왕으로 통치하고 예루살렘 성전을 크게 확장했습니다.']
];

const reading = [
  ['수전절과 성전', '예수님이 예루살렘에 계셨던 수전절은 마카비 시대 성전 재봉헌을 기념하는 절기예요.', '요한복음 10:22', 'JHN/10/22'],
  ['헤롯과 로마', '마태복음은 예수님의 탄생 배경으로 헤롯 왕을, 누가복음은 로마 황제 아우구스투스를 언급해요.', '마태복음 2:1', 'MAT/2/1'],
  ['바리새인과 사두개인', '당시 유대 사회에는 율법과 신앙을 이해하는 여러 흐름이 있었어요. 사도행전은 두 집단이 부활을 어떻게 다르게 보았는지 보여줍니다.', '사도행전 23:6–8', 'ACT/23/6']
];

const periodNames = ['헬라 문화', '프톨레마이오스', '셀레우코스', '마카비·하스몬', '로마·헤롯'];

export function bibleBackgroundScreen() {
  return `<header class="page-heading"><p class="eyebrow">BIBLE BACKGROUND</p><h1>성경 배경지식</h1>
    <p class="lead">성경을 읽을 때 마주치는 시대와 사람, 관습을 살펴보세요.</p></header>
    <section class="card bible-background-panel" aria-labelledby="intertestamental-title">
      <figure class="bible-background-cover">
        <img src="./bible-background-jerusalem.jpg" alt="언덕 너머로 보이는 예루살렘 성벽과 성전 삽화">
        <figcaption>제2성전기 예루살렘을 상상해 그린 삽화</figcaption>
      </figure>
      <h2 id="intertestamental-title">신구약 중간기</h2>
      <p>헬라 왕국에서 로마로 이어지는 유다의 역사를 따라가 보세요.</p>
      <fieldset class="bible-background-timeline">
        <legend>시대별 연표</legend>
        <div class="bible-background-periods">${periods.map(([date],index)=>`
          <label class="bible-background-period">
            <input type="radio" name="background-period" value="${index}"${index===0?' checked':''}>
            <span><strong>${periodNames[index]}</strong><small>${date}</small></span>
          </label>`).join('')}</div>
        ${periods.map(([,title,body],index)=>`
          <article class="bible-background-event" data-period="${index}">
            <h3>${title}</h3><p>${body}</p>
          </article>`).join('')}
      </fieldset>
      <footer class="bible-background-sources">참고 자료
        <a href="https://cojs.org/political_and_social_structures_in_hellenistic_judea_-332-63_bce/" target="_blank" rel="noopener noreferrer">헬라 시대 유다</a>
        <a href="https://api.pageplace.de/preview/DT0400.9781000107524_A40550006/preview-9781000107524_A40550006.pdf#page=22" target="_blank" rel="noopener noreferrer">역사 연표</a>
      </footer>
    </section>
    <section class="card bible-background-panel" aria-labelledby="background-reading-title">
      <h2 id="background-reading-title">본문과 함께 읽기</h2>
      <div class="bible-background-reading">${reading.map(([title,body,label,address])=>`
        <article><h3>${title}</h3><p>${body}</p>
          <button type="button" class="btn" data-atlas-ref="${address}">${label} →</button>
        </article>`).join('')}</div>
    </section>`;
}
