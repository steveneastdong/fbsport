// Nội dung Trung tâm trợ giúp (Tiếng Việt): cấu trúc, id, key phải giống hệt help.js, chỉ khác văn bản.

export const RULE_GROUPS = [
  { key: 'general', label: 'Chung' },
  { key: 'market', label: 'Loại kèo' },
  { key: 'sport', label: 'Môn thể thao' },
  { key: 'feature', label: 'Tính năng' },
]

export const RULES = [
  {
    id: 'basic',
    group: 'general',
    title: 'Cơ bản về đặt cược',
    blocks: [
      { p: 'Mọi cược đều dựa trên cược đã được hệ thống xác nhận. Sau khi xác nhận, cược không thể hủy hoặc thay đổi (trừ khi rút tiền sớm).' },
      {
        ul: [
          'Giới hạn tiền cược mỗi vé: 10 – 50,000. Cược Xâu áp dụng cùng giới hạn.',
          'Vé Cược chứa tối đa 10 lựa chọn cùng lúc. Mỗi trận chỉ được chọn một lựa chọn; chọn lựa chọn khác sẽ thay thế lựa chọn trước.',
          'Nếu tỷ lệ cược thay đổi khi đặt, kết quả sẽ theo "Cài đặt - Thay đổi tỷ lệ cược": Chấp nhận tỷ lệ tốt hơn / Chấp nhận mọi tỷ lệ / Không chấp nhận thay đổi. Nếu không chấp nhận thay đổi, bạn phải xác nhận lại.',
          'Không thể đặt cược khi kèo bị tạm khóa (hiển thị biểu tượng ổ khóa).',
        ],
      },
    ],
  },
  {
    id: 'settle',
    group: 'general',
    title: 'Thanh toán & Trả thưởng',
    blocks: [
      { p: 'Cược được thanh toán tự động sau khi trận đấu kết thúc và kết quả được xác nhận. Tiền thưởng được cộng thẳng vào số dư và bao gồm tiền cược.' },
      {
        table: {
          head: ['Kết quả', 'Trả thưởng'],
          rows: [
            ['Thắng', 'Tiền cược × Tỷ lệ'],
            ['Thắng Một Nửa', 'Tiền cược × (1 + Tỷ lệ) ÷ 2'],
            ['Hòa tiền', 'Hoàn tiền cược'],
            ['Thua Một Nửa', 'Tiền cược ÷ 2'],
            ['Thua', '0'],
            ['Hủy', 'Hoàn tiền cược'],
          ],
        },
      },
      { note: 'Cược vào sự kiện không còn tồn tại hoặc không xác định được kết quả sẽ được coi là "Hủy" và hoàn lại tiền cược.' },
    ],
  },
  {
    id: 'live',
    group: 'general',
    title: 'Cược trực tiếp',
    blocks: [
      { p: 'Trong trận đấu (trực tiếp), tỷ lệ và kèo thay đổi theo thời gian thực cùng với tỷ số và thời gian trận đấu.' },
      {
        ul: [
          'Ở bóng đá, tennis và thể thao điện tử, kèo bị tạm khóa trong thời gian ngắn (khoảng 8 giây) sau khi tỷ số thay đổi. Đặt cược và rút tiền sớm bị tạm dừng trong thời gian khóa.',
          'Kèo Hiệp 1 đóng khi hiệp 1 kết thúc; tất cả kèo đóng khi trận đấu kết thúc.',
          'Cược trực tiếp dùng tỷ lệ và kèo tại thời điểm hệ thống xác nhận cược.',
        ],
      },
    ],
  },
  {
    id: 'hcp',
    group: 'market',
    title: 'Kèo chấp (Châu Á)',
    blocks: [
      { p: 'Một số bàn thắng được cộng vào hoặc trừ khỏi một đội trước khi xác định kết quả. Kèo âm nghĩa là chấp bàn; kèo dương nghĩa là được chấp bàn.' },
      {
        ul: [
          'Kèo nguyên (vd. -1): nếu sau khi chấp trận đấu hòa, kết quả là Hòa tiền và tiền cược được hoàn lại.',
          'Kèo nửa (vd. -0.5): không thể hòa tiền, chỉ có Thắng hoặc Thua.',
          'Kèo một phần tư (vd. -0/0.5, -0.5/1): tiền cược được chia đôi và mỗi nửa được thanh toán theo một trong hai kèo, nên có thể Thắng Một Nửa hoặc Thua Một Nửa.',
          'Kèo chấp bóng đá trực tiếp: chỉ tính bàn thắng sau khi bạn đặt cược; tỷ số lúc đặt không được tính. Ví dụ: ở tỷ số 1-0 bạn cược Chủ nhà -0.5 và tỷ số cuối là 2-1. Tỷ số kể từ khi đặt là 1-1 nên cược thua.',
          'Kèo chấp bóng rổ, chấp set / chấp ván tennis và chấp map thể thao điện tử: thanh toán theo tỷ số chung cuộc của cả trận (số set hoặc tổng số ván / map).',
        ],
      },
      { tool: 'hcp', p: 'Dùng máy tính bên dưới để thử các tỷ số khác nhau.' },
    ],
  },
  {
    id: 'ou',
    group: 'market',
    title: 'Tài / Xỉu',
    blocks: [
      { p: 'Tổng của trận đấu (bàn thắng, điểm, ván, hạ gục / hiệp) được so sánh với mức kèo.' },
      {
        ul: [
          'Nếu tổng cao hơn mức kèo thì Tài thắng; thấp hơn thì Xỉu thắng; bằng mức kèo nguyên thì Hòa tiền.',
          'Kèo một phần tư (vd. 2.5/3) cũng được chia đôi và thanh toán riêng.',
          'Tài / Xỉu (kể cả trực tiếp) dùng tổng cả trận, nên bàn thắng trước khi bạn đặt cược cũng được tính.',
        ],
      },
    ],
  },
  {
    id: 'win',
    group: 'market',
    title: '1X2 / Đội thắng trận',
    blocks: [
      { ul: ['Kèo 1X2 bóng đá có lựa chọn "Hòa" và được thanh toán theo kết quả 90 phút (bao gồm thời gian bù giờ), không tính hiệp phụ và đá luân lưu.', 'Bóng rổ, tennis và thể thao điện tử là kèo hai cửa, thanh toán theo đội/người thắng cuối cùng.'] },
    ],
  },
  {
    id: 'other',
    group: 'market',
    title: 'Tỷ số chính xác / Chẵn-Lẻ / Cả hai đội ghi bàn',
    blocks: [
      {
        ul: [
          'Tỷ số chính xác: dự đoán đúng tỷ số cả trận. Cược chỉ thắng khi tỷ số khớp hoàn toàn.',
          'Ở bảng tỷ số bóng đá thông thường, Khác áp dụng khi một đội ghi hơn bốn bàn. Tỷ số tỷ lệ cao phải khớp chính xác. Tỷ số ngược thắng khi tỷ số chung cuộc khác lựa chọn.',
          '3+ bao gồm ba bàn. Chấp 3 cửa tính sau khi cộng mức chấp cho đội nhà. Cược 1X2 và cả hai đội ghi bàn cần đúng cả hai điều kiện.',
          'Chẵn / Lẻ: tổng cả trận (bàn thắng, điểm, ván) là số chẵn hay lẻ. Số 0 được tính là Chẵn.',
          'Cả hai đội ghi bàn: "Có" nếu cả hai đội đều ghi bàn, ngược lại là "Không".',
        ],
      },
    ],
  },
  {
    id: 'half',
    group: 'market',
    title: 'Kèo Hiệp 1',
    blocks: [{ p: 'Kèo chấp Hiệp 1 và Tài/Xỉu Hiệp 1 chỉ thanh toán theo tỷ số hiệp 1. Chúng được thanh toán ngay khi hiệp 1 kết thúc, bất kể kết quả hiệp 2.' }],
  },
  {
    id: 'parlay',
    group: 'market',
    title: 'Cược Xâu',
    blocks: [
      { p: 'Kết hợp các lựa chọn từ 2 trận khác nhau trở lên thành một cược. Các tỷ lệ được nhân với nhau.' },
      {
        ul: [
          'Không thể kết hợp các lựa chọn của cùng một trận.',
          'Cược Xâu được thanh toán khi mọi trận đều có kết quả. Nếu bất kỳ trận nào thua, cả cược thua.',
          'Nếu một trận Hòa tiền hoặc Hủy, trận đó được tính tỷ lệ 1; trận Thắng Một Nửa và Thua Một Nửa dùng hệ số tương ứng.',
          'Ví dụ: tiền cược 100, A @1.90 Thắng, B @2.00 Thắng Một Nửa, tiền thưởng = 100 × 1.90 × (1 + 2.00) ÷ 2 = 285.',
          'Cược hệ thống: khi có từ 3 lựa chọn trở lên, bạn có thể cược tất cả các tổ hợp Xâu 2, Xâu 3… hoặc toàn bộ cùng lúc (vd. 3 lựa chọn = 3 cược Xâu 2 + 1 cược Xâu 3 = "Xâu hệ thống 3 (4 cược)"). Số tiền nhập là cho mỗi cược; mỗi tổ hợp thanh toán riêng, nên vẫn có thể nhận lại tiền khi một lựa chọn thua.',
        ],
      },
    ],
  },
  {
    id: 'football',
    group: 'sport',
    title: 'Bóng đá',
    blocks: [{ ul: ['Thanh toán theo kết quả 90 phút (bao gồm thời gian bù giờ), không tính hiệp phụ và đá luân lưu.', 'eFootball (trận 12 phút) áp dụng cùng quy tắc và thanh toán theo toàn bộ thời gian trận.', 'Kèo phạt góc và thẻ phạt tính trong cả 90 phút (Tài/Xỉu phạt góc hiệp 1 chỉ tính hiệp 1). Mỗi thẻ vàng hoặc thẻ đỏ tính là một thẻ; hai thẻ vàng dẫn đến thẻ đỏ tính là hai.', 'Cơ hội kép thắng nếu một trong hai kết quả đã chọn xảy ra; Hòa hoàn tiền được hoàn lại nếu trận hòa.', 'Hiệp 1/Cả trận: phải đoán đúng cả kết quả hiệp 1 và kết quả cả trận.', 'Bàn thắng đầu tiên / Bàn thắng thứ N: thanh toán ngay khi bàn thắng đó được ghi; nếu không còn bàn thắng nào, "Không có bàn" thắng. Sau mỗi bàn thắng sẽ mở kèo mới.', 'Khoảng tổng số bàn thắng (0-1 / 2-3 / 4-6 / 7+) và Tài/Xỉu bàn thắng đội nhà / đội khách thanh toán theo tỷ số 90 phút.'] }],
  },
  {
    id: 'basketball',
    group: 'sport',
    title: 'Bóng rổ',
    blocks: [{ ul: ['Tất cả kèo đều bao gồm hiệp phụ.', 'NBA và CBA thi đấu 4 hiệp; eBasketball là 4 × 5 phút.'] }],
  },
  {
    id: 'tennis',
    group: 'sport',
    title: 'Tennis',
    blocks: [{ ul: ['Thắng 2 trên 3 set: tay vợt thắng 2 set trước sẽ thắng trận.', 'Kèo chấp set (kèo chính) thanh toán theo tỷ số set chung cuộc, vd. -1.5 chỉ thắng khi tay vợt thắng 2-0.', 'Kèo chấp ván và Tổng số ván được tính trên số ván của tất cả các set trong trận.', 'Cược vào trận không hoàn thành (vd. bỏ cuộc) sẽ bị hủy, trừ kèo thắng thua (Moneyline).'] }],
  },
  {
    id: 'volleyball',
    group: 'sport',
    title: 'Bóng Chuyền',
    blocks: [{ ul: ['Thắng 3 trên 5 set: đội thắng 3 set trước sẽ thắng trận. Set 1–4 chơi đến 25 điểm, set quyết định (set 5) chơi đến 15 điểm; mỗi set phải thắng cách biệt 2 điểm.', 'Kèo chấp, Tài/Xỉu tổng điểm và Chẵn/Lẻ tổng điểm được tính trên số điểm của tất cả các set trong trận.', 'Kèo Winner thanh toán theo tỷ số set. Cược vào trận không hoàn thành sẽ bị hủy, trừ các kèo đã có kết quả.'] }],
  },
  {
    id: 'tabletennis',
    group: 'sport',
    title: 'Bóng Bàn',
    blocks: [{ ul: ['Thắng 3 trên 5 game: tay vợt thắng 3 game trước sẽ thắng trận. Mỗi game chơi đến 11 điểm và phải thắng cách biệt 2 điểm.', 'Kèo chấp, Tài/Xỉu tổng điểm và Chẵn/Lẻ tổng điểm được tính trên số điểm của tất cả các game trong trận.', 'Kèo Winner thanh toán theo tỷ số game. Cược vào trận không hoàn thành (vd. bỏ cuộc) sẽ bị hủy, trừ các kèo đã có kết quả.'] }],
  },
  {
    id: 'badminton',
    group: 'sport',
    title: 'Cầu Lông',
    blocks: [{ ul: ['Thắng 2 trên 3 game: tay vợt thắng 2 game trước sẽ thắng trận. Mỗi game chơi đến 21 điểm và phải thắng cách biệt 2 điểm; khi hòa 29-29, ai ghi điểm thứ 30 sẽ thắng game.', 'Kèo chấp, Tài/Xỉu tổng điểm và Chẵn/Lẻ tổng điểm được tính trên số điểm của tất cả các game trong trận.', 'Kèo Winner thanh toán theo tỷ số game. Cược vào trận không hoàn thành (vd. bỏ cuộc) sẽ bị hủy, trừ các kèo đã có kết quả.'] }],
  },
  {
    id: 'beachvolleyball',
    group: 'sport',
    title: 'Bóng Chuyền Bãi Biển',
    blocks: [{ ul: ['Thắng 2 trên 3 set: đội thắng 2 set trước sẽ thắng trận. Set 1–2 chơi đến 21 điểm, set quyết định (set 3) chơi đến 15 điểm; mỗi set phải thắng cách biệt 2 điểm.', 'Kèo chấp, Tài/Xỉu tổng điểm và Chẵn/Lẻ tổng điểm được tính trên số điểm của tất cả các set; kèo Winner thanh toán theo tỷ số set.'] }],
  },
  {
    id: 'futsal',
    group: 'sport',
    title: 'Futsal',
    blocks: [{ ul: ['Hai hiệp, mỗi hiệp 20 phút. 1X2, kèo chấp và Tài/Xỉu thanh toán theo kết quả khi hết thời gian thi đấu chính thức (không tính hiệp phụ và loạt sút luân lưu).', 'Kèo Hiệp 1 thanh toán theo tỷ số hết hiệp 1.'] }],
  },
  {
    id: 'handball',
    group: 'sport',
    title: 'Bóng Ném',
    blocks: [{ ul: ['Hai hiệp, mỗi hiệp 30 phút. 1X2 (có thể hòa), kèo chấp và Tài/Xỉu thanh toán theo kết quả khi hết thời gian thi đấu chính thức, không tính hiệp phụ và loạt ném luân lưu.'] }],
  },
  {
    id: 'icehockey',
    group: 'sport',
    title: 'Khúc Côn Cầu Trên Băng',
    blocks: [{ ul: ['Ba hiệp, mỗi hiệp 20 phút. 1X2, kèo chấp và Tài/Xỉu thanh toán theo kết quả khi hết thời gian thi đấu chính thức (60 phút), không tính hiệp phụ và loạt sút luân lưu.'] }],
  },
  {
    id: 'snooker',
    group: 'sport',
    title: 'Bi-a Snooker',
    blocks: [{ ul: ['Trận đấu thi đấu theo số ván cố định, vd. chạm 5 (thắng 5 trên 9 ván).', 'Kèo chấp ván, Tài/Xỉu tổng ván và Chẵn/Lẻ tổng ván thanh toán theo tỷ số ván chung cuộc. Nếu trận đấu không hoàn thành, cược sẽ bị hủy, trừ các kèo đã có kết quả.'] }],
  },
  {
    id: 'chinese8ball',
    group: 'sport',
    title: 'Bi-a Trung Quốc',
    blocks: [{ ul: ['Trận đấu thi đấu theo số ván cố định, vd. chạm 6 (thắng 6 trên 11 ván).', 'Kèo chấp ván, Tài/Xỉu tổng ván và Chẵn/Lẻ tổng ván thanh toán theo tỷ số ván chung cuộc. Nếu trận đấu không hoàn thành, cược sẽ bị hủy, trừ các kèo đã có kết quả.'] }],
  },
  {
    id: 'baseball',
    group: 'sport',
    title: 'Bóng Chày',
    blocks: [{ ul: ['Trận đấu gồm 9 hiệp; nếu hòa sau 9 hiệp sẽ đá thêm hiệp phụ cho đến khi có đội thắng. Tất cả các kèo đều tính hiệp phụ.', 'Kèo chấp, Tài/Xỉu tổng điểm và Chẵn/Lẻ tổng điểm thanh toán theo tỷ số chung cuộc. Nếu trận đấu bị hoãn trước khi kết quả chính thức, cược sẽ bị hủy.'] }],
  },
  {
    id: 'cricket',
    group: 'sport',
    title: 'Cricket',
    blocks: [{ ul: ['Thể thức T20: mỗi đội đánh một lượt tối đa 20 over; lượt kết thúc sớm khi 10 wicket bị loại, và đội đuổi điểm kết thúc khi vượt qua mục tiêu.', 'Winner, kèo chấp, Tài/Xỉu tổng điểm và Chẵn/Lẻ tổng điểm thanh toán theo tổng điểm của cả hai lượt. Nếu hòa sẽ phân định bằng Super Over.'] }],
  },
  {
    id: 'ecricket',
    group: 'sport',
    title: 'Cricket Điện Tử',
    blocks: [{ ul: ['Trận đấu mô phỏng thể thức T10: mỗi đội đánh một lượt tối đa 10 over. Kèo và cách thanh toán theo luật Cricket.'] }],
  },
  {
    id: 'americanfootball',
    group: 'sport',
    title: 'Bóng Bầu Dục Mỹ',
    blocks: [{ ul: ['Bốn hiệp, mỗi hiệp 15 phút. Kèo chấp, Tài/Xỉu tổng điểm, Winner và Chẵn/Lẻ đều tính hiệp phụ.'] }],
  },
  {
    id: 'rugby',
    group: 'sport',
    title: 'Bóng Bầu Dục',
    blocks: [{ ul: ['Hai hiệp, mỗi hiệp 40 phút. 1X2 (có thể hòa), kèo chấp và Tài/Xỉu tổng điểm thanh toán theo kết quả khi hết thời gian thi đấu chính thức, không tính hiệp phụ.'] }],
  },
  {
    id: 'waterpolo',
    group: 'sport',
    title: 'Bóng Nước',
    blocks: [{ ul: ['Bốn hiệp, mỗi hiệp 8 phút. 1X2 (có thể hòa), kèo chấp và Tài/Xỉu thanh toán theo kết quả khi hết thời gian thi đấu chính thức, không tính loạt ném luân lưu.'] }],
  },
  {
    id: 'golf',
    group: 'sport',
    title: 'Golf',
    blocks: [{ ul: ['Đối đầu hai người qua 18 hố (par 72): người có ít gậy hơn sẽ thắng. Kèo 1X2 có lựa chọn hòa.', 'Kèo chấp gậy, Tài/Xỉu tổng gậy và Chẵn/Lẻ tổng gậy thanh toán theo tổng số gậy 18 hố của cả hai người. Nếu một trong hai bỏ cuộc hoặc bị loại, cược sẽ bị hủy.'] }],
  },
  {
    id: 'floorball',
    group: 'sport',
    title: 'Floorball',
    blocks: [{ ul: ['Ba hiệp, mỗi hiệp 20 phút. 1X2, kèo chấp và Tài/Xỉu thanh toán theo kết quả khi hết thời gian thi đấu chính thức, không tính hiệp phụ và loạt sút luân lưu.'] }],
  },
  {
    id: 'prediction',
    group: 'sport',
    title: 'Dự Đoán',
    blocks: [{ ul: ['Sự kiện Có / Không (vd. giá tiền mã hóa, thời tiết). Giá thay đổi theo xác suất trực tiếp; mỗi sự kiện thanh toán theo kết quả chính thức khi đóng.'] }],
  },
  {
    id: 'mma',
    group: 'sport',
    title: 'MMA',
    blocks: [{ ul: ['Ba hiệp, mỗi hiệp 5 phút. Kèo thắng thanh toán theo kết quả chính thức, bao gồm KO/TKO, khóa siết và tính điểm.', 'Tổng hiệp: vd. Tài 2.5 thắng nếu trận đấu kéo dài quá 2 phút 30 giây của hiệp 3. Đấu hết các hiệp: Có nếu trận đấu được phân định bằng tính điểm.'] }],
  },
  {
    id: 'boxing',
    group: 'sport',
    title: 'Quyền Anh',
    blocks: [{ ul: ['Mười hai hiệp, mỗi hiệp 3 phút. 1X2 có lựa chọn hòa (theo điểm của trọng tài).', 'Tổng hiệp và Đấu hết các hiệp thanh toán giống MMA.'] }],
  },
  {
    id: 'darts',
    group: 'sport',
    title: 'Phi Tiêu',
    blocks: [{ ul: ['Trận đấu thi đấu theo số leg cố định, vd. chạm 6 leg. Kèo chấp leg, Tài/Xỉu tổng leg và Chẵn/Lẻ thanh toán theo tỷ số leg chung cuộc.'] }],
  },
  {
    id: 'racing',
    group: 'sport',
    title: 'Đua Xe F1 / Mô Tô / Xe Đạp / Đua Xe',
    blocks: [{ ul: ['Đối đầu hai người: ai về đích ở vị trí tốt hơn (số nhỏ hơn) sẽ thắng.', 'Kèo chấp thứ hạng thanh toán theo chênh lệch thứ hạng về đích; Tổng thứ hạng là tổng thứ hạng của cả hai. Nếu một trong hai không xuất phát, cược sẽ bị hủy.'] }],
  },
  {
    id: 'multisport',
    group: 'sport',
    title: 'Thế Vận Hội / Á Vận Hội',
    blocks: [{ ul: ['Trận đấu theo luật của môn tương ứng (bóng rổ tính hiệp phụ; bóng đá theo kết quả hết thời gian thi đấu chính thức).'] }],
  },
  {
    id: 'specials',
    group: 'sport',
    title: 'Đặc Biệt',
    blocks: [{ ul: ['Sự kiện Có / Không liên quan đến các trận trong ngày (vd. hat-trick, thẻ đỏ). Thanh toán theo biên bản chính thức sau khi các trận liên quan kết thúc.'] }],
  },
  {
    id: 'esports',
    group: 'sport',
    title: 'Thể thao điện tử',
    blocks: [
      {
        ul: [
          'Kèo đội thắng trận và chấp map được thanh toán theo tỷ số chung cuộc của loạt trận (BO3 / BO5).',
          'Kèo Ván 1 / Map 1 (đội thắng, tổng hạ gục / hiệp, First Blood / Pistol Round) được thanh toán ngay khi Ván 1 kết thúc.',
          'Nếu trận đấu phải đấu lại vì bất kỳ lý do nào, kết quả trận đấu lại sẽ được áp dụng.',
        ],
      },
    ],
  },
  {
    id: 'vr',
    group: 'sport',
    title: 'Thể thao ảo',
    blocks: [
      {
        ul: [
          'Bóng đá ảo chạy theo vòng 3 phút. Bạn có thể đặt cược trước giờ bóng lăn; kèo bị tạm khóa khi trận bắt đầu và cược được thanh toán ngay khi trận kết thúc.',
          'Đua ngựa ảo (mỗi 2 phút) và đua chó ảo (mỗi 90 giây): Thắng là về nhất, Top 2 là hai vị trí đầu.',
          'Kết quả ảo do hệ thống tạo ngẫu nhiên và không liên quan đến sự kiện thực tế.',
        ],
      },
    ],
  },
  {
    id: 'outright',
    group: 'sport',
    title: 'Cược vô địch',
    blocks: [
      {
        ul: [
          'Cược vô địch đóng vào cuối mùa giải và được thanh toán theo bảng xếp hạng cuối cùng.',
          'Vô địch: hạng 1. Top 4: bốn đội đứng đầu cuối mùa. Xuống hạng: các đội cuối bảng (3 đội cuối với giải có từ 8 đội trở lên, nếu không thì 1 đội cuối). Vào chung kết: hai đội đứng đầu cuối mùa.',
          'Trong môi trường demo này, một mùa giải kéo dài 1 – 2 giờ, và mùa tiếp theo bắt đầu ngay sau khi mùa trước đóng.',
        ],
      },
    ],
  },
  {
    id: 'cashout',
    group: 'feature',
    title: 'Rút tiền sớm',
    blocks: [
      { p: 'Trước khi trận đấu kết thúc, bạn có thể rút tiền sớm một cược chưa thanh toán theo giá trị hiện tại. Giá trị được cộng ngay vào số dư và cược không tham gia thanh toán sau đó nữa.' },
      {
        ul: [
          'Giá trị = Tiền cược × Tỷ lệ đã cược ÷ Tỷ lệ hiện tại × 95%, tối đa 98% số Tiền thắng.',
          'Trong cược xâu, các trận đã thắng được tính theo kết quả của chúng. Cược đã thua không thể rút tiền sớm.',
          'Rút tiền sớm bị tạm dừng khi kèo bị tạm khóa. Nếu giá trị thay đổi trước khi bạn xác nhận, "Cài đặt - Thay đổi rút tiền sớm" quyết định có tự động chấp nhận giá trị mới hay không.',
          'Sự kiện Thể thao ảo đã bắt đầu không thể rút tiền sớm.',
        ],
      },
    ],
  },
  {
    id: 'reserve',
    group: 'feature',
    title: 'Đặt hẹn đặt cược',
    blocks: [
      { p: 'Đặt tỷ lệ mục tiêu cao hơn tỷ lệ hiện tại. Khi tỷ lệ đạt mục tiêu, hệ thống tự động đặt cược theo tỷ lệ mục tiêu.' },
      {
        ul: [
          'Chỉ áp dụng cược đơn. Không hỗ trợ cược xâu, Thể thao ảo và Cược vô địch.',
          'Tiền cược bị đóng băng khi bạn hẹn đặt.',
          'Lệnh chờ hết hạn và được hoàn tiền đầy đủ nếu: không khớp trong vòng 30 phút, hoặc lệnh chờ trước trận vẫn chưa khớp khi trận bắt đầu.',
          'Lệnh chờ chưa khớp có thể hủy bất cứ lúc nào trong "Cược của tôi - Hẹn Đặt", và tiền cược được hoàn lại.',
        ],
      },
    ],
  },
  {
    id: 'oddsfmt',
    group: 'feature',
    title: 'Loại tỷ lệ cược',
    blocks: [
      { p: 'Bạn có thể thay đổi cách hiển thị tỷ lệ cược trong "Cài đặt - Loại tỷ lệ". Thanh toán luôn dùng tỷ lệ thập phân.' },
      {
        table: {
          head: ['Loại', 'Ý nghĩa'],
          rows: [
            ['Kèo Châu Âu', 'Tiền thưởng = Tiền cược × Tỷ lệ (đã gồm tiền cược)'],
            ['Hồng Kông', 'Lãi ròng = Tiền cược × Tỷ lệ (chưa gồm tiền cược)'],
            ['Malaysia', 'Dương: giống Hồng Kông; âm: số tiền phải cược để thắng 1'],
            ['Indonesia', '≥1: giống Hồng Kông; âm: số tiền phải cược để thắng 1'],
            ['Mỹ', '+150: cược 100 thắng 150; -200: cược 200 thắng 100'],
          ],
        },
      },
      { tool: 'odds' },
    ],
  },
]

export const GUIDES = [
  {
    id: 'single',
    icon: 'football',
    title: 'Cách đặt cược đơn',
    sub: 'Đặt cược đầu tiên trong 3 bước',
    steps: [
      { t: 'Chọn trận đấu', d: 'Ở trang chủ, chọn "Trực tiếp / Hôm nay / Sớm" và tìm trận bạn muốn. Chạm vào thẻ trận để mở chi tiết và xem tất cả kèo.' },
      { t: 'Chạm vào tỷ lệ', d: 'Chạm nút tỷ lệ. Lựa chọn được thêm vào vé cược ở cuối trang và nút chuyển sang trạng thái đã chọn. Chạm lại để bỏ chọn.' },
      { t: 'Nhập tiền cược và xác nhận', d: 'Mở vé cược và nhập tiền cược bằng bàn phím số (10 – 50,000). Số tiền thắng hiển thị bên dưới. Chạm "Đặt cược" để hoàn tất.' },
      { t: 'Kiểm tra cược', d: 'Chạm biểu tượng cược ở góc trên bên phải để mở "Cược của tôi". Cược chưa thanh toán sẽ được thanh toán tự động sau khi trận kết thúc.' },
    ],
    link: { name: 'home', query: { tab: 'today' } },
  },
  {
    id: 'parlay',
    icon: 'all',
    title: 'Cách đặt cược xâu',
    sub: 'Kết hợp nhiều trận, tỷ lệ nhân lên',
    steps: [
      { t: 'Chọn nhiều trận', d: 'Chọn một lựa chọn từ mỗi trận trong nhiều trận (chỉ một lựa chọn mỗi trận). Tab "Cược Xâu" ở trang chủ chỉ liệt kê các trận trước giờ có thể xâu.' },
      { t: 'Chuyển sang Cược Xâu', d: 'Khi vé cược có từ 2 lựa chọn trở lên, chạm "Cược Xâu" ở trên cùng. Màn hình hiển thị "Xâu N" và tỷ lệ tổng hợp.' },
      { t: 'Nhập tiền cược và đặt', d: 'Nhập một mức tiền cược. Tất cả lựa chọn phải thắng mới được trả thưởng (trận Hòa tiền được tính là 1). Khi có từ 3 lựa chọn trở lên, chạm "Cược hệ thống" để cược thêm các tổ hợp, một lựa chọn thua sẽ không mất tất cả.' },
    ],
    link: { name: 'home', query: { tab: 'parlay' } },
  },
  {
    id: 'handicap',
    icon: 'swap',
    title: 'Hiểu về Kèo chấp và Tài/Xỉu',
    sub: 'Hòa tiền, Thắng Một Nửa và Thua Một Nửa trong kèo Châu Á',
    steps: [
      { t: 'Đọc kèo', d: '"Chủ nhà -0.5" nghĩa là Chủ nhà chấp nửa bàn, nên Chủ nhà phải thắng. "Khách +0.5" nghĩa là Khách được chấp nửa bàn, nên hòa hoặc thắng đều tính là thắng.' },
      { t: 'Kèo một phần tư', d: '"-0/0.5" = một nửa tiền cược vào 0, một nửa vào -0.5. Nếu Chủ nhà thắng, bạn thắng toàn bộ. Nếu hòa, kèo 0 là Hòa tiền và kèo -0.5 thua, nên kết quả là Thua Một Nửa.' },
      { t: 'Tài / Xỉu', d: '"Tài 2.5" thắng nếu có từ 3 bàn trở lên. Với "Tài 2.5/3" khi có đúng 3 bàn, kèo 2.5 thắng và kèo 3 Hòa tiền, nên kết quả là Thắng Một Nửa.' },
      { t: 'Tự thử', d: 'Dùng máy tính kèo chấp bên dưới: nhập tỷ số và kèo để xem kết quả thanh toán ngay lập tức.' },
    ],
    tool: 'hcp',
    link: { name: 'help', query: { tab: 'rules', sec: 'hcp' } },
    linkText: 'Xem luật kèo chấp',
  },
  {
    id: 'cashout',
    icon: 'records',
    title: 'Cách rút tiền sớm',
    sub: 'Chốt lời trước khi trận kết thúc',
    steps: [
      { t: 'Mở cược chưa thanh toán', d: 'Vào "Cược của tôi - Chưa thanh toán". Cược có thể rút tiền sớm hiển thị "Rút tiền sớm ¥số tiền" ở phía dưới.' },
      { t: 'Xác nhận số tiền', d: 'Chạm nút để vào trạng thái xác nhận, rồi chạm "Xác nhận" để rút tiền sớm theo giá trị hiện tại. Giá trị thay đổi theo tỷ lệ trực tiếp.' },
      { t: 'Nhận tiền', d: 'Số tiền được cộng ngay vào số dư và cược hiển thị "Đã rút tiền sớm".' },
    ],
    link: { name: 'records' },
  },
  {
    id: 'reserve',
    icon: 'timer',
    title: 'Cách đặt hẹn đặt cược',
    sub: 'Đặt tỷ lệ mục tiêu, tự động khớp',
    steps: [
      { t: 'Thêm vào vé cược', d: 'Chọn một lựa chọn trước trận hoặc trực tiếp (không phải Thể thao ảo hay Cược vô địch), rồi chạm "+Hẹn Đặt" cạnh ô tiền cược trong vé cược.' },
      { t: 'Đặt tỷ lệ mục tiêu', d: 'Dùng "− / +" để chỉnh tỷ lệ mục tiêu. Tỷ lệ phải cao hơn tỷ lệ hiện tại. Nút chuyển thành "Hẹn Đặt".' },
      { t: 'Chờ khớp lệnh', d: 'Tiền cược được đóng băng trước. Khi tỷ lệ đạt mục tiêu, cược tự động khớp và bạn được thông báo. Trong "Cược của tôi - Hẹn Đặt" bạn có thể xem thời gian còn lại hoặc hủy.' },
    ],
    link: { name: 'home', query: { tab: 'early' } },
  },
  {
    id: 'vr',
    icon: 'horse',
    title: 'Thể thao ảo hoạt động thế nào',
    sub: 'Vòng 90 giây, có kết quả ngay',
    steps: [
      { t: 'Chọn môn', d: 'Dùng menu tiêu đề ở trên cùng để chuyển sang "Thể thao ảo", rồi chọn Bóng đá ảo, Đua ngựa hoặc Đua chó.' },
      { t: 'Đặt cược trong lúc đếm ngược', d: 'Bạn có thể đặt cược đến khi đếm ngược bắt đầu kết thúc; kèo bị tạm khóa khi cuộc đua bắt đầu. Ở Đua ngựa / Đua chó bạn có thể cược Thắng (hạng 1) hoặc Top 2 (hai vị trí đầu).' },
      { t: 'Xem cuộc đua', d: 'Hoạt ảnh phát trực tiếp và cược được thanh toán ngay sau khi kết thúc. Kết quả cũ nằm trong "Kết quả" ở trang Thể thao ảo.' },
    ],
    link: { name: 'virtual' },
  },
]
