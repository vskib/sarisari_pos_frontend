import InfoPage, { LAWS } from '../components/InfoPage.jsx';

// For the people who sign in: the owner and the cashiers. Customers have their own page, Privacy.jsx.
const text = {
  tl: {
    title: 'Kasunduan sa paggamit ng app',
    updated: 'Disyembre 13, 2026',
    intro: 'Para ito sa mga gumagamit ng TindaFlow sa tindahan: ang may-ari at ang mga cashier. Kapag nag-sign in ka, sumasang-ayon ka sa mga nakasulat dito.',
    sections: [
      ['Ang account mo', [
        'Sariling account lang ang gamitin mo. Huwag ibigay sa iba ang password o PIN mo.',
        'Mag-sign out kung hindi sa iyo ang phone o computer na ginamit mo.',
        'Sabihin agad sa may-ari kung nawala ang phone o may nakaalam ng password mo.',
      ]],
      ['Ang impormasyon ng mga customer', [
        'Huwag sabihin sa iba, i-post, o i-screenshot para ikalat ang pangalan at utang ng mga customer. Gamitin lang ito sa trabaho sa tindahan.',
        'Sabihin sa customer na ise-save ang pangalan at utang nila bago mo sila idagdag sa listahan.',
        ['Protektado sila ng ', LAWS.privacy, '. Maaaring may pananagutan sa batas ang gumamit nito sa mali.'],
      ]],
      ['Pagbebenta at pagtatala', [
        'Itala nang tama ang bawat benta, utang, bayad, at perang inilabas o idinagdag sa kaha.',
        'I-void lang ang benta kung may totoong dahilan, at isulat ang dahilan.',
        'Kapag nagbenta ka nang walang internet, nasa phone o computer pa lang ang benta. Huwag burahin ang data ng browser hanggang ma-upload ito.',
      ]],
      ['Ano ang sine-save tungkol sa iyo', [
        'Ang pangalan mo, ang email mo sa pag-sign in, at ang mga benta at iba pang itinala mo sa app. Nakikita ng may-ari kung sino ang gumawa ng bawat benta.',
        'Kung cashier ka: kung anong oras ka huling nagsimulang magbenta, at kung kailan ka huling aktibo sa app. Nag-e-email ang app sa may-ari kapag nagsimula ka. Ang pinakabago lang ang naka-save sa app, hindi ang mga nakaraang araw.',
        'Kapag may maling PIN na nailagay sa account mo, o binuksan ito pagkatapos ng oras ng tindahan, makikita iyon ng may-ari. Buburahin ito pagkatapos ng 30 araw.',
        'Puwede mong hilingin sa may-ari na makita ito o itama ang mali.',
      ]],
      ['Para sa may-ari', [
        'Bigyan ng sariling account ang bawat cashier, at isara ang account kapag umalis na sila.',
        'Mag-download ng backup nang regular, at itago ito kung saan ikaw lang ang makakabukas.',
        'Estimate lang ang tubo na ipinapakita ng app. Bilangin pa rin ang pera at paninda.',
      ]],
      ['Kapag hindi sinunod', [
        'Puwedeng isara ng may-ari ang account ng cashier na hindi sumunod dito.',
      ]],
    ],
    other: { to: '/privacy', label: 'Basahin ang Privacy policy ng app' },
  },
  en: {
    title: 'User agreement for the app',
    updated: 'December 13, 2026',
    intro: 'This is for the people who use TindaFlow in the store: the owner and the cashiers. When you sign in, you agree to what is written here.',
    sections: [
      ['Your account', [
        'Use only your own account. Do not give your password or PIN to anyone.',
        'Sign out if the phone or computer you used is not yours.',
        'Tell the owner right away if the phone is lost or someone learned your password.',
      ]],
      ['Information about customers', [
        'Do not tell others, post, or share screenshots of customers’ names and Utang. Use them only for work in the store.',
        'Tell the customer that their name and Utang will be saved before you add them to the list.',
        ['They are protected by the ', LAWS.privacy, '. Someone who misuses their information may have to answer for it under the law.'],
      ]],
      ['Selling and recording', [
        'Record every sale, Utang, payment, and cash taken from or added to the drawer correctly.',
        'Void a sale only for a real reason, and write the reason.',
        'When you sell without internet, the sale is only on the phone or computer at first. Do not clear the browser’s data until it is uploaded.',
      ]],
      ['What is saved about you', [
        'Your name, your sign-in email, and the sales and other things you record in the app. The owner can see who made each sale.',
        'If you are a cashier: the time you last started selling, and when you were last active in the app. The app emails the owner when you start. Only the latest is kept in the app, not earlier days.',
        'When a wrong PIN is typed on your account, or it is opened after store hours, the owner can see it. This is deleted after 30 days.',
        'You can ask the owner to show you this, or to correct a mistake.',
      ]],
      ['For the owner', [
        'Give each cashier their own account, and turn it off when they leave.',
        'Download a backup regularly, and keep it where only you can open it.',
        'The profit shown in the app is only an estimate. Still count your cash and stock.',
      ]],
      ['If the agreement is not followed', [
        'The owner can turn off the account of a cashier who does not follow it.',
      ]],
    ],
    other: { to: '/privacy', label: 'Read the Privacy policy of the app' },
  },
};

export default function Rules() { return <InfoPage text={text} />; }
