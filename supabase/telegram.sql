-- (اختياري) إشعار تليغرام تلقائي للأدمن عند كل طلب جديد. شغّله بعد schema.sql
-- 1) أنشئ بوت من @BotFather وخذ التوكن، وأرسل للبوت رسالة، ثم خذ chat_id من @userinfobot
-- 2) بدّل القيمتين تحت ثم Run. التوكن يتخزن بجدول مغلق ما يوصله المتصفح.
create extension if not exists pg_net with schema extensions;
insert into app_config values ('telegram_token','ضع-توكن-البوت-هنا') on conflict (key) do update set value = excluded.value;
insert into app_config values ('telegram_chat','ضع-chat-id-هنا') on conflict (key) do update set value = excluded.value;

create or replace function notify_telegram() returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare tok text; chat text; msg text;
begin
  select value into tok from app_config where key = 'telegram_token';
  select value into chat from app_config where key = 'telegram_chat';
  if tok is null or chat is null or tok like 'ضع%' then return null; end if;
  select 'طلب جديد من ' || s.name || ' (' || s.whatsapp || E')\n' ||
         string_agg(case n.type when 'photo_glass' then 'فوتو زجاج' when 'multi' then 'ملتي' when 'photo_multi' then 'فوتو ملتي'
           when 'blocks_blue' then 'بلوكات أزرق' when 'blocks_green' then 'بلوكات أخضر' when 'photo_blocks_blue' then 'فوتو بلوكات أزرق'
           when 'photo_blocks_green' then 'فوتو بلوكات أخضر' when 'bifocal' then 'بايفوكل' else 'بلاستيك أبيض' end
         || ' | ' || case n.eye when 'R' then 'يمين' else 'يسار' end
         || ' | SPH ' || (case when n.sph > 0 then '+' else '' end) || to_char(n.sph,'FM990.00') || ' | CYL ' || (case when n.cyl > 0 then '+' else '' end) || to_char(n.cyl,'FM990.00')
         || case when n.add_pw > 0 then ' | ADD ' || '+' || to_char(n.add_pw,'FM990.00') else '' end
         || ' | ×' || n.qty, E'\n' order by n.id)
    into msg from nt n join shops s on s.id = n.shop_id group by s.name, s.whatsapp limit 1;
  perform net.http_post(url := 'https://api.telegram.org/bot' || tok || '/sendMessage',
    headers := '{"Content-Type":"application/json"}'::jsonb, body := jsonb_build_object('chat_id', chat, 'text', msg));
  return null;
exception when others then return null;   -- فشل الإشعار ما يمنع حفظ الطلب
end $$;
drop trigger if exists orders_telegram on orders;
create trigger orders_telegram after insert on orders referencing new table as nt for each statement execute function notify_telegram();
