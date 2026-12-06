import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { ChevronDown, ChevronUp, HelpCircle } from 'lucide-react-native';

interface FAQItem {
  question: string;
  answer: string;
}

const FAQS: FAQItem[] = [
  {
    question: "How close is the calorie estimate?",
    answer: "A photo estimates the foods, calories, protein, carbs, fat, and fiber. It is not a lab result. On Today, open the meal and adjust the portion or the cooking oil if the plate was bigger or cooked with more oil.",
  },
  {
    question: "What happens when I log my weight?",
    answer: "Choose Pounds (lbs) or Kilograms (kg) in Settings under Units & Fasting Schedule. Today, the weight log, Insights, and your goal use that unit. Logging a weight updates your profile. Your daily calorie target stays as you set it.",
  },
  {
    question: "How does the fasting timer work?",
    answer: "On Today, tap Staples, Quick Add, fasting. Then tap Fasting to start or stop, and tap the plan next to it to choose 16:8, 14:10, or 18:6. You can also set that plan in Settings. While a fast is running, the timer shows how long it has been going. Fasting does not change your calorie target.",
  },
  {
    question: "What is Quick Add?",
    answer: "Quick Add lets you type a meal without a photo or a barcode. You can tap 200, 350, 500, or 750 calories, or type your own. Protein, carbs, fat, and fiber are optional. A blank fiber field is saved as 0 g.",
  },
  {
    question: "What is weekly calorie banking?",
    answer: "Today and Insights add up unused calories from the previous 6 days. A day counts only when it has a meal and that meal total is under your calorie target. The bank is a number you can read. It does not change your daily target, and it does not protect your streak.",
  },
  {
    question: "What can I do before the trial?",
    answer: "One food photo, from the camera or Photo Library, is saved on this phone. A failed reading does not use it. The next photo, a barcode, Quick Add, or a staple starts a 7-day free trial. Water, weight, and fasting do not need the trial. You pay nothing on the day the trial starts.",
  },
  {
    question: "Can I add a voice note?",
    answer: "No. The app does not record audio. On Snap & Log, tap Add a note under Photo Library and Scan Barcode, before a camera photo or a Photo Library photo. That typed note is sent with the photo. A barcode scan does not use it. After the meal is saved, a new note does not change it.",
  },
  {
    question: "Can I set a cuisine?",
    answer: "Yes. In Settings, choose Standard, Indian Homestyle, East Asian, Middle Eastern, or Latin American. The next photo uses that choice. You can still adjust the cooking oil on the meal.",
  },
  {
    question: "What if a barcode is missing details?",
    answer: "You can type the calories on the barcode screen before you log it. Fiber is shown when the package lists it. If the package has no fiber, that meal is 0 g.",
  },
  {
    question: "What happens if I miss a day?",
    answer: "You start with 1 streak freeze. The next time you log after a missed day, that freeze is used and the streak continues. If no freeze is left, the streak starts again at 1.",
  },
  {
    question: "Where do my photos go?",
    answer: "A food photo is sent to Google only to estimate that meal, after you allow it in Settings under Account & Security. The saved meal and photo stay on this phone. They are not sold.",
  },
  {
    question: "How do I export my meals?",
    answer: "Open Insights. Export PDF and Export CSV need the 7-day trial or a paid plan. Either one opens the iPhone share sheet. A meal with no fiber leaves that column blank.",
  },
  {
    question: "How do I cancel?",
    answer: "In Settings, under Subscription Plan, a Pro member taps Manage Subscription. That opens your Apple subscriptions, where you can cancel. You can also open the iPhone Settings app, tap your name, then Subscriptions.",
  },
];

export const FAQAccordion: React.FC = () => {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const toggleExpand = (index: number) => {
    setExpandedIndex(expandedIndex === index ? null : index);
  };

  return (
    <View style={styles.container}>
      <View style={styles.titleRow}>
        <HelpCircle size={18} color="#4F46E5" />
        <Text style={styles.title}>Frequently Asked Questions</Text>
      </View>

      {FAQS.map((faq, index) => {
        const isOpen = expandedIndex === index;
        return (
          <View key={index} style={styles.faqCard}>
            <TouchableOpacity style={styles.questionBtn} onPress={() => toggleExpand(index)} activeOpacity={0.7}>
              <Text style={styles.questionText}>{faq.question}</Text>
              {isOpen ? <ChevronUp size={18} color="#4F46E5" /> : <ChevronDown size={18} color="#94A3B8" />}
            </TouchableOpacity>

            {isOpen && <Text style={styles.answerText}>{faq.answer}</Text>}
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  faqCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  questionBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
  },
  questionText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
    flex: 1,
    paddingRight: 10,
  },
  answerText: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 19,
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 2,
  },
});
